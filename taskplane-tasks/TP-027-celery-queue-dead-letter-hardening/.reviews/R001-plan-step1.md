# R001 Plan Review — Step 1

Verdict: **REVISE**

Plan covers queue names, route map, CPU guidance, outbox max-attempt migration, atomic JobRun helpers, retry helper, duplicate-delivery guard. Good base. Two policy gaps still block deterministic dead-letter behavior.

## Blocking gaps

1. **Running-job crash/stale policy missing**

   `acks_late=True` + provider/time-limit crash can leave `JobRun.status=running` after `start_job` but before `fail_job`. Celery redelivery/duplicate then hits planned `start_job(... started=False, reason=running)` and no-ops forever. Job never reaches `failed` or `dead_letter`.

   Fix plan:
   - Define stale `running` threshold per category or from task time limits.
   - Decide transition: stale `running` may be retried (`running` -> `running`, increment attempt) or marked failed/dead-letter by maintenance/helper.
   - Add test: simulate running job older than threshold, duplicate delivery or maintenance moves it to retry/dead-letter path.

2. **Nonretryable errors can stay retryable `failed`**

   Plan says validation/mismatch/unsupported errors do not retry. But generic `fail_job` marks `failed` when `attempts < max_attempts`. Since planned `start_job` allows `failed` -> `running`, later duplicate/manual delivery can run provider/domain mutation anyway.

   Fix plan:
   - Define terminal handling for nonretryable JobRun-backed errors: mark `dead_letter` immediately, or force `max_attempts=attempts` before `fail_job`, or add explicit helper outcome that blocks future starts.
   - Tests: mismatch/validation error leaves terminal state and later duplicate does not call provider/domain mutation.

## Non-blocking notes

- Route plan matches existing `CELERY_TASK_ROUTES` and prod `-Q default,stt,llm,research,artifacts,outbox,maintenance`; adding `CELERY_TASK_QUEUES` + route-resolution tests is right.
- Outbox default/data migration to max 10 is consistent with reliability plan. Keep terminal rows unchanged.
- Backoff countdown indexing (`attempts - 1`) is clear. Keep docs explicit that listed backoffs are scheduled only before remaining attempts.
- CPU guidance conservative enough for Hostinger 2 vCPU. No compose/VPS mutation needed unless tests prove drift.

## Required before Step 2

Update `STATUS.md` Step 1 policy with stale-running policy and nonretryable-terminal policy, including test expectations.
