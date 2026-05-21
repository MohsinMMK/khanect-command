# Code Review: Step 2 durable outbox replay

## Verdict

REQUEST_CHANGES

## Findings

### 1. Status `eligible_count` uses wrong stale-lock timeout

- File: `apps/api/core/status.py:98-102`
- Severity: medium

`outbox_status_summary()` marks stale `in_progress` rows eligible after `OUTBOX_BACKLOG_DEGRADED_AFTER_SECONDS`. Dispatcher uses `DEFAULT_LOCK_TIMEOUT_SECONDS = 120` in `core.outbox._eligible_filter()`. Default backlog threshold is 60s, so status can report `eligible_count=1` and age/degrade for a 61s-old in-flight row while dispatcher will not reclaim it until 120s.

Step 1 contract says status eligible rows must mirror dispatcher eligibility. Current fresh-in-progress test only checks `locked_at=now`, so mismatch not covered.

Fix: share eligibility helper/lock-timeout constant with dispatcher, or expose single query builder used by both status and dispatch. Add test with `IN_PROGRESS locked_at=now-61s` under default/60s backlog threshold: `eligible_count` stays 0 until dispatcher lock timeout.

## Verification

- `git diff 20e92962fd462e3803697bc1d1bb9106530edf16..HEAD --name-only` run.
- `git diff 20e92962fd462e3803697bc1d1bb9106530edf16..HEAD` reviewed.
- Changed files read for context: model, migration, outbox, services, status, tests, prompt/status.
- `cd apps/api && python3 manage.py test core.tests.test_outbox_dispatcher` failed: `ModuleNotFoundError: No module named 'django'`.
- `git diff --check 20e92962fd462e3803697bc1d1bb9106530edf16..HEAD` passed.
