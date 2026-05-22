# R001 Code Review — Step 4: Add queue/dead-letter tests

Verdict: REVISE

## Findings

### 1. Nonretryable command mismatch dead-letter rolls back
Severity: High

`apps/api/core/tasks.py:285-292` starts/dead-letters job inside outer `transaction.atomic()`, then raises `RuntimeError` before atomic exits. Exception rolls back savepoint, so `fail_job(... terminal=True)` is lost. New test at `apps/api/core/tests/test_celery_queue_dead_letter.py:265-281` expects `DEAD_LETTER`, but real DB state remains pre-start/queued after rollback.

Fix: move mismatch dead-letter outside raising transaction, or catch/commit transition before raising. Re-run test after deps available.

### 2. Stale-attempt guards only cover STT; other JobRun tasks can still mutate/emit from obsolete attempts
Severity: High

Step 4 plan required stale `expected_attempt` task tests with no domain side effects. New tests only exercise STT. Other changed task paths still violate contract:

- `generate_with_ollama`: `succeed_job(... expected_attempt=attempt)` can no-op, but `llm.completed` still emits at `apps/api/core/tasks.py:240-247`. Failure path emits `llm.failed` and `_retry_after_failure` can schedule retry after `fail_job` no-op at `251-264` / `267-280`.
- `run_searxng_search`: success omits `expected_attempt` entirely at `778`, then rewrites research rows/tool/workflow and emits `research.completed` at `779-816`.
- `generate_artifact`: mutates artifact to `processing` before attempt recheck at `888-896`, then can mark `ready`/emit `artifact.ready` even if `succeed_job` no-ops at `905-917`; failure paths likewise mutate/emit/retry at `920-962`.

Fix: gate domain mutation/events/retry on successful transition, or recheck current attempt immediately before each mutation path. Add stale-attempt tests for llm/research/artifacts, not only STT.

## Verification

- `git diff 9f9bf39..HEAD --name-only` run.
- `git diff 9f9bf39..HEAD` run for changed source/tests.
- `python3 -m py_compile apps/api/core/tasks.py apps/api/core/tests/test_celery_queue_dead_letter.py` passed.
- `cd apps/api && python3 manage.py test core.tests.test_celery_queue_dead_letter --verbosity 2` blocked: `ModuleNotFoundError: No module named 'django'`.
