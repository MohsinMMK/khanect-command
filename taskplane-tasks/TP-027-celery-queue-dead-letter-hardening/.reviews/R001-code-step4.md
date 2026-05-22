# R001 Code Review — Step 4: Add queue/dead-letter tests

Verdict: REVISE

## Findings

### 1. Stale worker can still mutate domain state after provider returns
Severity: High

`apps/api/core/tasks.py:130-156` creates `TranscriptSegment`, marks `AudioChunk` transcribed, and emits `audio_chunk.transcribed` even if `succeed_job(... expected_attempt=attempt)` no-ops because newer attempt already owns job. New test `test_stale_attempt_success_path_skips_provider_domain_and_outbox` only patches `start_job` to stale attempt, so `_attempt_current` exits before provider call. It does not cover real race: old attempt starts current, newer retry starts while old provider call runs, old provider returns success, then stale completion mutates domain before `succeed_job` rejection.

Same pattern exists failure path: stale worker can mark chunk failed, emit `stt.failed`, and `_retry_after_failure` may schedule retry after `fail_job` returned `attempt_mismatch`.

Fix: after provider returns and before domain mutation/event/retry, re-check current attempt or make domain mutation conditional on successful `succeed_job`/`fail_job` transition. Add task-level test where provider succeeds/fails, `succeed_job`/`fail_job` no-ops due attempt mismatch, and assert no segment/audio/outbox mutation and no Celery retry.

## Verification

- `git diff 9f9bf39..HEAD --name-only` run.
- `git diff 9f9bf39..HEAD` run.
- `python3 -m py_compile apps/api/core/tasks.py apps/api/core/tests/test_celery_queue_dead_letter.py` passed.
- `cd apps/api && python3 manage.py test core.tests.test_celery_queue_dead_letter --verbosity 2` blocked: `ModuleNotFoundError: No module named 'django'`.
