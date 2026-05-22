# R001 Code Review — Step 4: Add queue/dead-letter tests

Verdict: REVISE

## Findings

### 1. Retry/backoff contract still under-tested
Severity: High

`apps/api/core/tests/test_celery_queue_dead_letter.py:137` only asserts `Retry` is raised for STT. It never verifies `self.retry(...)` countdown or `max_retries`, and it has no LLM/research/artifact coverage despite Step 4 matrix requiring all four categories. Test can pass with wrong backoff table or wrong retry cap.

Fix: patch bound task retry path/helper and assert `countdown` + `max_retries` for STT, LLM, research, artifacts; assert exhausted attempt does not retry and leaves `dead_letter`.

### 2. Stale task completion side effects not protected by tests
Severity: High

`apps/api/core/tests/test_celery_queue_dead_letter.py:102` covers `succeed_job(...)` helper no-op only. It does not execute representative task stale-success path. Current `transcribe_audio_chunk` creates `TranscriptSegment`, mutates `AudioChunk`, and emits `audio_chunk.transcribed` before `succeed_job(...)` can reject stale `expected_attempt`, so stale workers can still create domain side effects while JobRun transition no-ops. Step 4 required no domain mutation/event on stale attempt.

Fix: add task-level stale-attempt test: running job `attempts=2`, old worker attempt `1`, provider returns success, assert no `TranscriptSegment`, no `AudioChunk` transcribed mutation, no outbox event, and job remains running/newer attempt owned.

### 3. Nonretryable task path missing
Severity: Medium

Step 4 matrix requires validation/mismatch/nonretryable path: no provider call, no Celery retry, terminal `dead_letter`. New tests only cover retryable STT failure and duplicate skips. No command/job mismatch or validation path proves nonretryable errors bypass retry and become terminal.

Fix: add representative nonretryable task test (command/job mismatch or validation failure) with retry mocked; assert retry not called, provider not called, `JobRun.status == dead_letter`.

## Verification

- `git diff 9f9bf39..HEAD --name-only` run.
- `git diff 9f9bf39..HEAD` run.
- `cd apps/api && python3 manage.py test core.tests.test_celery_queue_dead_letter` failed: `ModuleNotFoundError: No module named 'django'`.
