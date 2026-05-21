# Code Review: Step 2 durable outbox replay

## Verdict

REQUEST_CHANGES

## Findings

### 1. `eligible_count` treats non-stale `in_progress` rows as retry-eligible

- File: `apps/api/core/status.py:97-101`
- Severity: medium

`outbox_status_summary()` builds `eligible` from all non-published/non-dead-letter rows with `next_attempt_at is null|<=now`. Claimed `in_progress` rows set `next_attempt_at=None`, so they count as eligible immediately, before lock timeout. `oldest_eligible_age_seconds` can also age from healthy in-flight dispatch rows, causing false backlog/degraded status.

This conflicts with Step 1 ops contract: only pending/failed due rows plus stale `in_progress` rows should be eligible.

Fix: reuse same eligibility logic as dispatcher, or mirror it here:

- `pending|failed` + `published_at is null` + `dead_lettered_at is null` + due `next_attempt_at`
- OR `in_progress` + `published_at is null` + `locked_at < now - lock_timeout`

Add test where fresh `IN_PROGRESS` event with `locked_at=now` has `eligible_count=0` and does not drive `oldest_eligible_age_seconds`/degraded.

## Verification

- `git diff 20e92962fd462e3803697bc1d1bb9106530edf16..HEAD --name-only` run.
- `git diff 20e92962fd462e3803697bc1d1bb9106530edf16..HEAD` scoped to changed core files reviewed.
- Targeted tests attempted:
  - `cd apps/api && python manage.py test core.tests.test_outbox_dispatcher` failed: `python: command not found`
  - `cd apps/api && python3 manage.py test core.tests.test_outbox_dispatcher` failed: `ModuleNotFoundError: No module named 'django'`
