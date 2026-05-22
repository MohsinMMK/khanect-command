# R001 Plan Review — Step 3: Harden JobRun retry/dead-letter transitions

Verdict: REVISE

## Blocking finding

1. Atomicity plan still incomplete for `succeed_job` / `fail_job`.
   - Step 3 plan now says `start_job` refetches by id with `select_for_update` and returns `JobStartResult`.
   - Task requirement says `JobRun` attempts/max attempts/status transitions must be atomic and observable.
   - Current code has `succeed_job(job)` / `fail_job(job, ...)` mutating loaded model instances. Plan does not explicitly replace these with locked/guarded transitions.
   - Risk: duplicate delivery can race: stale task can mark `succeeded` after newer retry, or final failure can overwrite terminal/success state.

## Required plan update

- State `succeed_job` and `fail_job`/`dead_letter_job` also refetch by id inside `transaction.atomic()` with `select_for_update` or conditional `UPDATE` guard.
- Define allowed transitions:
  - `succeed_job`: only `running -> succeeded`; terminal rows unchanged/no-op.
  - `fail_job`: only active/nonterminal rows; `running -> failed` when `attempts < max_attempts`, `running -> dead_letter` when exhausted or `terminal=True`.
  - stale/duplicate task finishing after newer state must not overwrite `succeeded` / `dead_letter` / newer attempt state.
- State helpers return refreshed job plus transition metadata or no-op reason, and emit logs/events only when transition actually happens.

## Non-blocking notes

- Prior R001 gaps are fixed: explicit terminal helper preserves `max_attempts`; outbox max-attempts migration included; task `bind=True` retry-helper contract included; task branch rule for `JobStartResult` included; terminal/nonretryable test noted.
- Keep outbox durable-state logic separate from Celery retry logic. Dispatcher must never delete failed/dead-letter rows.
