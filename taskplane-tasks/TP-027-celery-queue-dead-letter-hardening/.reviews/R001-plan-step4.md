# R001 Plan Review — Step 4: Add queue/dead-letter tests

Decision: REVISE

## Must fix before implementation

1. Add Celery retry/backoff tests, not only `JobRun` transition tests.
   - Step 1 policy required bound tasks + `self.retry(countdown=..., max_retries=...)` for retryable provider failures.
   - Current Step 4 matrix does not assert retry helper/countdown/max_retries behavior.
   - Add tests for representative `stt`, `llm`, `research`, `artifacts` retryable failures: first failed attempt schedules expected countdown; exhausted attempt does not retry and leaves `dead_letter`.

2. Add nonretryable task-path tests.
   - Status mentions terminal nonretryable at helper/transition level, but plan needs concrete task coverage.
   - Cover command/job mismatch or validation/unsupported path: no provider call, no Celery retry, `JobRun` terminal/dead-letter per Step 1 policy.

3. Add stale attempt-token race coverage through public helpers and at least one task path.
   - Matrix covers stale `expected_attempt` no-op, good.
   - Also assert stale completion emits no success/failure event or domain mutation. This protects “old attempt cannot overwrite newer running/succeeded/dead-letter state”.

4. Add route tests through actual Celery router, not settings dict only.
   - Use `app.amqp.router.route(...)` or equivalent resolution for named tasks.
   - Keep settings assertions for queue declarations, but route resolution catches Celery config drift.

5. Add migration/default coverage explicitly.
   - Plan says model default max_attempts=10, good.
   - Also test data migration behavior if feasible: nonterminal old rows with max_attempts=5 become 10; terminal rows remain unchanged. If migration tests too heavy, record reason and cover model/default plus migration file inspection.

## Good plan pieces

- Queue matrix covers required queues plus unknown/default fallback.
- `JobRun` helper matrix covers queued/failed starts, fresh/stale running, terminal skip, exhaustion, and attempt mismatch.
- Outbox matrix covers replay preservation, capped delay, dead-letter exclusion, reclaim behavior, and max_attempts default.
- Representative STT duplicate tests align with idempotency/duplicate-delivery risk.

## Required STATUS update

Before coding Step 4, update Step 4 test matrix with:
- Celery retry/countdown/max_retries assertions by category.
- Nonretryable task-path assertion.
- Actual router resolution method.
- Migration/default coverage decision.

