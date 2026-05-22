# R001 Code Review — Step 4: Add queue/dead-letter tests

Verdict: REVISE

## Findings

### 1. Nonretryable task errors can remain `failed`, not `dead_letter`
Severity: High

Policy in `STATUS.md` says validation/mismatch/unsupported errors terminal immediately. Helper detects nonretryable errors (`apps/api/core/tasks.py:60-67`), but most task exception paths call `fail_job(... terminal=False)` first, then helper re-raises without retry. Example: artifact generation can raise `ValueError("Unsupported artifact kind...")` from `generate_artifact_content`; `generate_artifact` records `failed` at `apps/api/core/tasks.py:972-980`, then `_retry_after_failure` re-raises at `apps/api/core/tasks.py:995`. Job stays nonterminal `failed`, so later enqueue/start can retry validation failure.

Tests only prove command mismatch terminal (`apps/api/core/tests/test_celery_queue_dead_letter.py:265-282`) and research generic path uses `terminal=_is_nonretryable_error` (`apps/api/core/tasks.py:870-875`). STT/LLM/artifacts nonretryable paths remain uncovered.

Fix: pass `terminal=_is_nonretryable_error(exc)` (or call `dead_letter_job`) before helper in all JobRun-backed task exception paths. Add task-level tests for at least artifact `ValueError` and one provider validation/mismatch path asserting `JobRun.Status.DEAD_LETTER` and no `self.retry`.

### 2. Command mismatch dead-letter misses already-running mismatched jobs
Severity: Medium

New command mismatch handling only dead-letters when `start_job(...).started` is true (`apps/api/core/tasks.py:302-306`). If mismatched job is already fresh `running`, `start_job` returns `started=False, reason="running"`; code raises mismatch error but leaves job `running`. Later stale retry can continue instead of terminal no-retry path.

Fix: mismatch should terminalize current nonterminal job regardless of fresh-running duplicate, with expected-attempt guard when available. Add test with mismatched `JobRun(status=RUNNING, attempts=1, started_at=now)`.

## Verification

- `git diff 9f9bf39..HEAD --name-only` run.
- `git diff 9f9bf39..HEAD` run for changed source/tests/status.
- Changed files/context read: `tasks.py`, `test_celery_queue_dead_letter.py`, `jobs.py`, `outbox.py`, settings, migration, prompt/status.
- `python3 -m py_compile apps/api/core/tasks.py apps/api/core/tests/test_celery_queue_dead_letter.py` passed.
- `git diff --check 9f9bf39..HEAD` passed.
- `cd apps/api && python3 manage.py test core.tests.test_celery_queue_dead_letter --verbosity 2` blocked locally: `ModuleNotFoundError: No module named 'django'`.
