# Code Review: Step 2 durable outbox replay

## Verdict

REQUEST_CHANGES

## Findings

### 1. `oldest_unpublished_age_seconds` now reports oldest eligible age, not oldest unpublished age

- File: `apps/api/core/status.py:98-125`
- Severity: medium

`active` is built from all non-published/non-dead-letter rows, but age uses `eligible.first()` and assigns same value to both `oldest_unpublished_age_seconds` and `oldest_eligible_age_seconds`. If all unpublished rows are fresh `in_progress` or failed with future `next_attempt_at`, status returns `unpublished_count > 0` with `oldest_unpublished_age_seconds == 0`. Field name becomes false and existing ops/docs still use it for backlog age.

Fix: compute two ages:

- `oldest_active = active.first()` -> `oldest_unpublished_age_seconds`
- `oldest_eligible = eligible.first()` -> `oldest_eligible_age_seconds`

Keep degradation tied to intended contract (`oldest_eligible` plus errors/dead letters), but keep legacy field honest.

### 2. Outbox operations doc stale after state-machine change

- File: `docs/operations/outbox-dispatcher.md:28-79`
- Severity: low

Doc still says dispatcher selects all unpublished rows, only tracks `attempts/published_at/last_error`, task summary only has `attempted/sent/failed`, and status payload only has old fields. Code now has `pending|in_progress|failed|published|dead_letter`, retry backoff, lock timeout reclaim, `dead_lettered`, and new status counts. This is ops-visible behavior.

Fix before delivery: update doc with state transitions, retry/dead-letter behavior, manual dead-letter reset path, new task return, and new `/api/status/` fields.

## Coverage notes

- Good coverage for success, transient failure, failed replay with stable event id, dead-letter exclusion, and fresh lock non-eligibility.
- Add status regression for future-scheduled failed or fresh `in_progress`: `oldest_unpublished_age_seconds` should age active backlog while `oldest_eligible_age_seconds` stays `0`.
- Useful follow-up: stale `in_progress` reclaim test showing attempts unchanged until send attempt.

## Verification

- `git diff 20e92962fd462e3803697bc1d1bb9106530edf16..HEAD --name-only` run.
- `git diff 20e92962fd462e3803697bc1d1bb9106530edf16..HEAD` reviewed.
- Changed files read: prompt/status, model, migration, outbox, services, status, tests, ops doc.
- `git diff --check 20e92962fd462e3803697bc1d1bb9106530edf16..HEAD` passed.
- `cd apps/api && python manage.py test core.tests.test_outbox_dispatcher` failed locally: `python: command not found`.
- `cd apps/api && python3 manage.py test core.tests.test_outbox_dispatcher` failed locally: `ModuleNotFoundError: No module named 'django'`.
