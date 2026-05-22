# R001 Code Review — Step 4: Add queue/dead-letter tests

Verdict: REVISE

## Findings

### 1. Stale research/artifact workers can clobber newer attempt state
Severity: High

`run_searxng_search` cleanup after provider-return mismatch uses stale in-memory `research_task.status` then saves `QUEUED` (`apps/api/core/tasks.py:809-817`). If newer attempt already moved same `ResearchTask` to `READY`, old worker overwrites it. Exception mismatch path (`apps/api/core/tasks.py:895-898`) skips cleanup entirely, leaving old workflow/tool call/task state. `generate_artifact` has same race: mismatch cleanup writes artifact `queued` and deletes all `artifact.processing` outbox rows for artifact (`apps/api/core/tasks.py:956-960`), so old attempt can overwrite newer `ready` state or delete newer attempt event. Exception mismatch path (`apps/api/core/tasks.py:1000-1003`) leaves stale `processing` state/event.

Fix: make cleanup attempt-scoped/conditional. Use guarded updates that only revert rows still owned by current attempt/state, never overwrite `READY`/`ready` or delete outbox rows from newer attempt. Add provider-return and provider-exception race tests where newer attempt completes before old worker returns.

### 2. Retry contract tests still do not prove task-level countdown/max_retries for LLM/research/artifacts
Severity: Medium

Step 4 plan required task retry tests fail if routed tasks are not bound or do not call retry helper. Current task-level coverage asserts `Retry` for STT and artifact only, and never checks `task.retry` countdown/max_retries on actual tasks (`apps/api/core/tests/test_celery_queue_dead_letter.py:152-170`, `299-312`). LLM/research remain helper-only via STT-shaped jobs (`apps/api/core/tests/test_celery_queue_dead_letter.py:137-150`), so `generate_with_ollama`, `process_meeting_command`, `update_meeting_summary`, or `run_searxng_search` could drop `_retry_after_failure(...)` and tests still pass.

Fix: patch actual task `.retry` or invoke task object with mocked retry for at least one LLM task and research task, asserting `Retry`, countdown, max_retries, and DB failed/dead-letter state.

### 3. Migration test only string-matches file, not behavior
Severity: Low

`test_outbox_model_default_is_10_and_migration_updates_nonterminal_only` only reads migration text and searches strings (`apps/api/core/tests/test_celery_queue_dead_letter.py:434-439`). It does not prove existing nonterminal `max_attempts=5` rows update to 10 while terminal rows stay unchanged. A refactor can keep strings while breaking migration behavior.

Fix: use `MigrationExecutor` or import/run migration function against test rows. If file-inspection fallback remains, record limitation in STATUS and add narrower assertions for operation/function names.

## Verification

- `git diff 9f9bf39..HEAD --name-only` run.
- `git diff 9f9bf39..HEAD` run.
- Read changed files/context: `apps/api/core/tasks.py`, `apps/api/core/tests/test_celery_queue_dead_letter.py`, `apps/api/core/jobs.py`.
- `python3 -m py_compile apps/api/core/tasks.py apps/api/core/tests/test_celery_queue_dead_letter.py` passed.
- `git diff --check 9f9bf39..HEAD` passed.
- `cd apps/api && python3 manage.py test core.tests.test_celery_queue_dead_letter -v 2` blocked locally: `ModuleNotFoundError: No module named 'django'`.
