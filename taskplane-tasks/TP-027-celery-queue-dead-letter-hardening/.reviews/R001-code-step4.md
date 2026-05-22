# R001 Code Review — Step 4: Add queue/dead-letter tests

Verdict: REVISE

## Findings

### 1. LLM-routed tasks still do not schedule Celery retries
Severity: High

`process_meeting_command`, `run_agentic_workflow`, and `update_meeting_summary` remain `bind=True` but their failure paths still end with bare `raise` instead of `_retry_after_failure(...)` (`apps/api/core/tasks.py:383-399`, `553-582`, `704-750`). Step 1 policy requires LLM/command/summary/agentic retry helper with countdown/max_retries. Step 4 tests only validate helper-level `llm` countdown with STT-shaped job, not actual LLM-routed task behavior (`apps/api/core/tests/test_celery_queue_dead_letter.py:137-170`). Retryable provider/RuntimeError failures in summary/agentic still become Celery failures, not scheduled retries.

Fix: call `_retry_after_failure(self, job, exc, "llm")` after failed JobRun transition for LLM-routed retryable paths, preserving nonretryable immediate raise. Add task-level retry tests for at least summary or agentic provider failure.

### 2. Stale attempt can still mutate command/summary/agentic domain state
Severity: High

Attempt guard only wraps JobRun final transition. `process_meeting_command` can create child jobs/artifacts and save command completion before `succeed_job(... expected_attempt=attempt)` (`apps/api/core/tasks.py:332-381`). `update_meeting_summary` writes summary fields before guarded `succeed_job` (`apps/api/core/tasks.py:668-702`). `run_agentic_workflow` creates tool calls/approval/memory and pauses workflow before guarded `succeed_job` (`apps/api/core/tasks.py:462-552`). If old worker returns after stale retry owns newer attempt, stale output mutates domain state and emits events even though JobRun completion no-ops. Step 4 only covers STT/research/artifact stale no-side-effect cases (`apps/api/core/tests/test_celery_queue_dead_letter.py:220-263`, `314-343`).

Fix: re-check `_attempt_current(job, attempt)` after provider/classifier/plan generation and before any domain write/event in command, summary, agentic. Add stale-return tests proving no child job/artifact, summary update, tool call, approval, memory, or outbox event occurs.

### 3. Agentic stale running jobs can never be reclaimed
Severity: Medium

`run_agentic_workflow` returns early when `workflow.status == "running" and job.status == RUNNING` (`apps/api/core/tasks.py:424-434`) before calling `start_job(job, category="agentic")`. This bypasses stale-running policy: stale running agentic jobs never increment attempt, retry, or dead-letter when max attempts exhausted. Existing JobRun unit tests cover generic stale `llm`, but no task-level agentic stale-running path.

Fix: let `start_job` decide fresh-vs-stale running before early return, or check freshness with same policy. Add test for stale running agentic job retry/dead-letter behavior.

## Verification

- `git diff 9f9bf39..HEAD --name-only` run.
- `git diff 9f9bf39..HEAD` run.
- Read changed files: `apps/api/core/tasks.py`, `apps/api/core/tests/test_celery_queue_dead_letter.py`, `apps/api/core/jobs.py`, task prompt/status/reviews.
- `python3 -m py_compile apps/api/core/tasks.py apps/api/core/tests/test_celery_queue_dead_letter.py` passed.
- `git diff --check 9f9bf39..HEAD` passed.
- `cd apps/api && python3 manage.py test core.tests.test_celery_queue_dead_letter -v 2` blocked locally: `ModuleNotFoundError: No module named 'django'`.
