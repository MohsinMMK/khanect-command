# R001 Code Review — Step 4: Add queue/dead-letter tests

Verdict: REVISE

## Findings

### 1. Stale-attempt no-side-effect coverage still misses research/artifacts, and code still mutates before attempt guard
Severity: High

Step 4 matrix requires stale `expected_attempt` task tests prove no domain side effects. New tests only cover STT (`apps/api/core/tests/test_celery_queue_dead_letter.py:220-263`). Other JobRun-backed paths still mutate before/without equivalent guard:

- `run_searxng_search` creates `WorkflowRun`/`ToolCall` and marks `ResearchTask` running before provider/attempt-current check (`apps/api/core/tasks.py:748-770`). Stale worker can leave rows/events from obsolete attempt.
- `generate_artifact` marks artifact `processing` and emits `artifact.processing` before attempt-current check (`apps/api/core/tasks.py:904-912`). Obsolete attempt can mutate UI-visible state before it returns `attempt_mismatch`.

Fix: add stale-attempt tests for research/artifacts (and LLM event behavior if feasible), then move attempt guard before domain mutations or gate mutations/events on successful current-attempt transition.

### 2. Nonretryable validation failures remain retryable outside command mismatch
Severity: High

Policy says validation/mismatch errors terminal immediately and no Celery retry. Test added only command mismatch (`apps/api/core/tests/test_celery_queue_dead_letter.py:265-282`). Shared helper retries any nonterminal job with countdown (`apps/api/core/tasks.py:60-67`). Example: missing/mismatched `research_task_id` raises `RuntimeError` at `apps/api/core/tasks.py:748-750`, then generic exception path calls `fail_job(... expected_attempt=attempt)` and `_retry_after_failure(..., "research")` at `apps/api/core/tasks.py:861-891`. First attempt becomes `failed` + retry, not terminal dead-letter.

Fix: classify validation/mismatch as nonretryable before helper, dead-letter terminal, and add tests asserting no `self.retry` for research/artifact/LLM validation paths, not only command path.

## Verification

- `git diff 9f9bf39..HEAD --name-only` run.
- `git diff 9f9bf39..HEAD` run.
- Changed source/test files read for context.
- `python3 -m py_compile apps/api/core/tasks.py apps/api/core/tests/test_celery_queue_dead_letter.py` passed.
- `cd apps/api && python3 manage.py test core.tests.test_celery_queue_dead_letter --verbosity 2` blocked: `ModuleNotFoundError: No module named 'django'`.
- `git diff --check 9f9bf39..HEAD` passed.
