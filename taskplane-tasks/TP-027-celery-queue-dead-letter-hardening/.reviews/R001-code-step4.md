# R001 Code Review — Step 4: Add queue/dead-letter tests

Verdict: REVISE

## Findings

### 1. Retry/dead-letter contract still untested
Severity: High

`apps/api/core/tests/test_celery_queue_dead_letter.py` never asserts Celery retry behavior promised in Step 1/STATUS: bound tasks, retry countdowns/max_retries, retryable vs nonretryable split, and exhausted attempt leaving `dead_letter` with no retry. Current tasks also appear unbound (`@app.task(...)`, no `bind=True`) and no `_retry` helper exists, but Step 4 tests pass over that gap. This lets required retry policy ship unimplemented.

Fix: add tests that fail unless STT/LLM/research/artifact task failure calls `self.retry(...)` with expected countdown/max_retries on retryable failures, skips retry on nonretryable mismatch/validation, and marks exhausted jobs `dead_letter`.

### 2. Task side-effect guard coverage too thin
Severity: Medium

Step 4 matrix requires stale `expected_attempt` no-op with no domain mutation/event plus provider failure reaching failed/dead-letter statuses. New tests only cover STT terminal/fresh-running provider skip. They do not prove stale worker completion cannot create transcript/artifact/command mutations or emit success/failure events after newer attempt owns job.

Fix: add representative stale-attempt task test that attempts stale success/failure path and asserts no TranscriptSegment/artifact/command mutation and no outbox event emitted; add provider-failure tests for failed then dead-letter status.

### 3. Outbox reclaim behavior untested
Severity: Medium

Plan required fresh vs stale `in_progress` reclaim coverage. New outbox tests cover failed publish and final dead-letter, but not `claim_event`/`dispatch_pending_events` exclusion of fresh locks and reclaim of stale locks. Lock safety is core durability path for duplicate dispatch/replay.

Fix: add fresh `IN_PROGRESS` event with recent `locked_at` excluded, stale `IN_PROGRESS` event reclaimed and attempted.

## Verification

- `git diff 9f9bf39..HEAD --name-only` run.
- `git diff 9f9bf39..HEAD` run for changed files.
- `cd apps/api && python manage.py test core.tests.test_celery_queue_dead_letter` failed: `python: command not found`.
- `cd apps/api && python3 manage.py test core.tests.test_celery_queue_dead_letter` failed: `ModuleNotFoundError: No module named 'django'`.
