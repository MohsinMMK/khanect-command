# R001 Plan Review — Step 3

Verdict: REVISE

## Blocking issue

1. Missing attempt-token guard for stale duplicate completions.

Plan says stale duplicate task completions must not overwrite `succeeded`, `dead_letter`, or newer attempt state, but helper contract only says `succeed_job`/`fail_job` lock row and guard by status. With no schema change, status guard cannot distinguish old attempt from current attempt.

Failure case:
- attempt 1 starts, `attempts=1`, task hangs past stale threshold
- duplicate/redelivery starts attempt 2, `attempts=2`, status `running`
- old attempt 1 resumes and calls `succeed_job(job_id)`
- helper sees `running` and can mark attempt 2 as `succeeded`

Fix plan:
- `JobStartResult` must include `attempt_number` captured after increment.
- `succeed_job`, `fail_job`, and `dead_letter_job` must accept `expected_attempt` (or equivalent attempt token).
- Atomic update/lock must require `job.attempts == expected_attempt` plus status guard before terminal mutation.
- Tasks must pass `start_result.attempt_number` to all completion/failure helpers.
- Stale completion with mismatched attempt must no-op + structured log reason, not emit success/failure events.
- Tests must cover old attempt cannot overwrite newer running/succeeded/dead-letter state.

No new DB field needed if `attempts` used as token.

## Non-blocking notes

- Outbox migration plan sound: default/data migration to `max_attempts=10`, preserve terminal rows.
- `start_job` stale-running policy sound for visibility, but duplicate domain side effects remain possible after stale retry. Tests should at least prove JobRun state not corrupted; separate idempotency controls can handle domain duplicates.
- Keep nonretryable path explicit: force terminal dead-letter without lowering `max_attempts`; preserve policy observability.
