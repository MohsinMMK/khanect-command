# R001 Plan Review — Step 4: Add queue/dead-letter tests

Verdict: APPROVE

Plan now covers required Step 4 surface:
- Celery route resolution for all reliability queues plus unknown/default fallback.
- JobRun state machine: queued/failed start, fresh/stale running, terminal skip, exhausted dead-letter, expected-attempt guard.
- Representative task behavior: provider skip on duplicate/terminal, retryable failure, nonretryable terminal path.
- Outbox durability: payload/replay preservation, max-attempt dead-letter, capped delay, stale/fresh in-progress reclaim.
- Migration/default coverage for OutboxEvent max_attempts=10.

Required execution notes:
1. Tests must use real Celery router API, not only `settings.CELERY_TASK_ROUTES`; otherwise route config could drift from runtime behavior.
2. Retry tests must fail if tasks are not `bind=True` / no retry helper exists. Step 1 policy promised countdown/max_retries behavior; Step 4 should enforce it.
3. Stale `expected_attempt` tests must assert no domain side effects, not only no JobRun transition/event. Old worker completion must not create transcript/artifact/command mutation after newer attempt owns job.
4. Update any existing outbox tests still assuming max_attempts=5, or new suite will conflict with old regression expectations.
5. Migration test should prefer direct migration-function or MigrationExecutor coverage. File-inspection fallback acceptable only with recorded reason in STATUS.

No extra scope needed. Proceed with tests.
