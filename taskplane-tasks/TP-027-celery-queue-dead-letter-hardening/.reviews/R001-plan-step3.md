# R001 Plan Review — Step 3

Verdict: APPROVE

## Why

Revised Step 3 plan closes prior blocker.

- `JobStartResult.attempt_number` acts as attempt token.
- `succeed_job` / `fail_job` / `dead_letter_job` require `expected_attempt` plus `running` guard under `select_for_update`.
- Stale completion no-ops, logs structured reason, emits no JobRun success/failure event.
- `start_job` handles queued/failed/stale-running vs fresh-running/terminal with observable metadata.
- Tasks become bound, branch on start result, pass attempt token to completion/failure helpers.
- Outbox max-attempt migration/data policy remains durable and preserves terminal rows.

## Implementation notes

- Gate task-level `emit_event` calls on transition result too. Existing tasks emit failure/completion events outside helpers; stale no-op must not still publish misleading `*.failed` / `*.completed` job events.
- Keep nonretryable terminal policy explicit: mark `dead_letter` without lowering `max_attempts`; preserve retry policy visibility.
- Tests should cover stale old attempt cannot overwrite newer `running`, `succeeded`, or `dead_letter`, and cannot emit duplicate JobRun events.
