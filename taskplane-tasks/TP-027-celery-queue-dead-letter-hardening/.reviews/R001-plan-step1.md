# R001 Plan Review — Step 1: Design queue/dead-letter policy

**Decision:** APPROVE

## Findings

No blocking findings.

## Notes for implementation

- Plan now covers required queues, routing, retry/backoff, dead-letter semantics, CPU guidance, and schema/config decision.
- Atomic `JobRun` state-machine plan is strong: row lock/guard, terminal duplicate skip, fresh-running duplicate no-op, stale-running recovery, provider calls only after `started=True`.
- Retry helper contract resolves earlier gaps: retryable vs nonretryable split, countdown index, final exception behavior, Celery retry count alignment.
- Outbox plan aligns durability requirement: preserve rows, raise default max attempts to 10, migrate only nonterminal rows, keep replayable state.

## Required care during Step 2/3

- Prefer explicit terminal-failure API (`fail_job(..., terminal=True)` or `dead_letter_job`) over mutating `max_attempts` for nonretryable errors. Keeps configured max attempts observable.
- Make `start_job` signature carry category/stale threshold explicitly, or centralize job-type → threshold mapping. Avoid hidden defaults for STT/LLM.
- Add tests for: fresh duplicate running skips provider, stale running retries/dead-letters, terminal duplicate returns without side effects, nonretryable mismatch/validation never calls Celery retry.
- Keep compose unchanged unless tests prove drift. No VPS mutation.
