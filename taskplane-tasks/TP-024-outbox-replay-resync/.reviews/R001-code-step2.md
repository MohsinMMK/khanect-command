# Code Review: Step 2 durable outbox replay

## Verdict

REQUEST_CHANGES

## Findings

### 1. New status test asserts impossible `in_progress_count`

- File: `apps/api/core/tests/test_outbox_dispatcher.py:164-170`
- Severity: medium

`test_status_does_not_treat_fresh_in_progress_as_eligible()` creates two `OutboxEvent.Status.IN_PROGRESS` rows, then asserts `in_progress_count == 1`. Implementation counts all in-progress rows at `apps/api/core/status.py:111-114`, so expected value should be `2`. Step 1 ops contract says `in_progress_count` is separate from `eligible_count`; stale-but-not-yet-reclaimable rows should still count as in progress.

Fix: change assertion to `2` (or create only one in-progress row if test wants count 1). Keep `eligible_count == 0` for 61s lock because dispatcher lock timeout is 120s.

## Coverage notes

- Step 2 now covers success, transient failure, failed replay with stable event id, and dead-letter exclusion.
- Still useful before delivery: add stale `in_progress` reclaim test ensuring attempts do not increment until actual send, plus claim guard test for published/dead-letter/currently locked rows.

## Verification

- `git diff 20e92962fd462e3803697bc1d1bb9106530edf16..HEAD --name-only` run.
- `git diff 20e92962fd462e3803697bc1d1bb9106530edf16..HEAD` reviewed.
- Changed files read: model, migration, outbox, services, status, tests, prompt/status.
- `git diff --check 20e92962fd462e3803697bc1d1bb9106530edf16..HEAD` passed.
- `cd apps/api && python manage.py test core.tests.test_outbox_dispatcher` failed locally: `python: command not found`.
- `cd apps/api && python3 manage.py test core.tests.test_outbox_dispatcher` failed locally: `ModuleNotFoundError: No module named 'django'`.
