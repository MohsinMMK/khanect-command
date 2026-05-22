# R001 Code Review — Step 4: Add queue/dead-letter tests

Verdict: REVISE

## Findings

### 1. LLM-routed JobRun tasks still lack duplicate/attempt guards and retry/dead-letter coverage
Severity: High

Step 4 routes `core.process_meeting_command`, `core.update_meeting_summary`, and `core.run_agentic_workflow` to `llm`, but tests only exercise retry/dead-letter task behavior for STT/research/artifacts plus helper-level countdowns (`apps/api/core/tests/test_celery_queue_dead_letter.py:137-170`, `265-312`). Existing LLM task paths still violate Step 1 state-machine policy: `process_meeting_command` ignores `start_job` result for normal jobs and continues on fresh `running` duplicates (`apps/api/core/tasks.py:310-312`), then completes/fails without `expected_attempt` guard or Celery retry (`apps/api/core/tasks.py:368-385`). `update_meeting_summary` and `run_agentic_workflow` have same no-skip/no-attempt-guard/no-retry pattern (`apps/api/core/tasks.py:432-433`, `548-564`, `581-582`, `679-719`). Duplicate delivery can double-run command/summary/agentic work; stale completion can overwrite newer attempt; retryable provider failures remain Celery-failed without scheduled retry/backoff.

Fix: bind/harden all JobRun-backed LLM tasks or explicitly document why excluded. Add tests for fresh-running duplicate skip, stale attempt no-op, retryable failure countdown, and exhausted dead-letter for command/summary/agentic representative paths.

## Verification

- `git diff 9f9bf39..HEAD --name-only` run.
- `git diff 9f9bf39..HEAD` run for changed source/tests/status.
- Changed files/context read: `tasks.py`, `test_celery_queue_dead_letter.py`, `jobs.py`, `outbox.py`, `settings.py`, migration, prompt/status.
- `python3 -m py_compile apps/api/core/tasks.py apps/api/core/tests/test_celery_queue_dead_letter.py` passed.
- `git diff --check 9f9bf39..HEAD` passed.
- `cd apps/api && python manage.py test core.tests.test_celery_queue_dead_letter -v 2` blocked locally: `python: command not found`.
- `cd apps/api && python3 manage.py test core.tests.test_celery_queue_dead_letter -v 2` blocked locally: `ModuleNotFoundError: No module named 'django'`.
