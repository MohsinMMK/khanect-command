# R001 Code Review — Step 4: Add queue/dead-letter tests

Verdict: REVISE

## Findings

### 1. Agentic fresh-running duplicates delete existing tool calls before skip
Severity: High

`run_agentic_workflow` deletes `ToolCall` rows before `start_job(...)` decides whether current task should run (`apps/api/core/tasks.py:426-432`). Fresh duplicate with `job.status=running` and existing tool calls returns `reason=running`, but data already gone. Violates Step 4 duplicate/no-side-effect contract. Current tests only cover STT duplicates; no agentic duplicate test exists (`apps/api/core/tests/test_celery_queue_dead_letter.py:188-218`).

Fix: call `start_job` before deleting old tool calls. Delete/rebuild only when `start.started` true. Add test: running agentic job + existing tool call -> task returns `running`, provider not called, tool call remains.

### 2. Research/artifact stale-after-provider paths still leave domain side effects
Severity: Medium

Attempt guard after provider return prevents final success, but earlier side effects remain. Research creates `WorkflowRun`/`ToolCall` and marks `ResearchTask` running before provider call (`apps/api/core/tasks.py:778-797`); if newer attempt takes over during provider call, function returns `attempt_mismatch` at lines 809-810, leaving stale running workflow/tool call/task. Artifact marks artifact `processing` and emits `artifact.processing` before provider call (`apps/api/core/tasks.py:930-941`); newer attempt during generation returns at lines 949-950 with stale processing state/event left behind. Tests only cover initial stale start for research/artifact (`apps/api/core/tests/test_celery_queue_dead_letter.py:314-345`), not provider-return race like STT test does at lines 241-263.

Fix: either make pre-provider side effects idempotent/reclaimable and tested, or move them after attempt-current checks with cleanup on mismatch. Add provider-return-after-newer-attempt tests for research and artifact that assert no leaked workflow/tool call/status/event.

### 3. LLM/research/artifact task-level retry contracts not enforced
Severity: Medium

Step 4 plan required task retry tests to fail if routed tasks are not bound or do not call retry helper. Suite only exercises actual task retry for STT (`apps/api/core/tests/test_celery_queue_dead_letter.py:152-170`). LLM/research/artifact coverage is helper-only with STT-shaped jobs (`apps/api/core/tests/test_celery_queue_dead_letter.py:137-150`), so `process_meeting_command`, `update_meeting_summary`, `run_agentic_workflow`, `run_searxng_search`, or `generate_artifact` could drop `_retry_after_failure(...)` and tests still pass.

Fix: add at least one task-level retryable failure test for LLM and one for research/artifacts, asserting `Retry`, countdown, max_retries, and failed/dead-letter DB state.

## Verification

- `git diff 9f9bf39..HEAD --name-only` run.
- `git diff 9f9bf39..HEAD` run.
- Read changed files/context: `apps/api/core/tasks.py`, `apps/api/core/tests/test_celery_queue_dead_letter.py`, `apps/api/core/jobs.py`, `apps/api/core/outbox.py`, `apps/api/config/settings.py`, `apps/api/config/celery.py`.
- `python3 -m py_compile apps/api/core/tasks.py apps/api/core/tests/test_celery_queue_dead_letter.py` passed.
- `git diff --check 9f9bf39..HEAD` passed.
- `cd apps/api && python3 manage.py test core.tests.test_celery_queue_dead_letter -v 2` blocked locally: `ModuleNotFoundError: No module named 'django'`.
