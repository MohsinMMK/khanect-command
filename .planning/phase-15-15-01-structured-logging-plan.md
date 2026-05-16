# Implementation Plan

## Goal
Add minimal structured JSON logging for HTTP requests, Celery jobs, and provider health/calls without changing data model or leaking payload contents.

## Tasks
1. **Add structured logging utility**: Create small JSON formatter plus safe context helpers.
   - File: `apps/api/core/logging.py`
   - Changes: add `JsonLogFormatter`, `safe_extra(**fields)`, `log_event(logger, level, event, **fields)`, and redaction/truncation helpers for errors. Allow JSON-safe scalar/list/dict only; stringify UUID/datetime.
   - Acceptance: unit test formats record as JSON with `timestamp`, `level`, `logger`, `message`, `event`, and supplied extras; rejects or stringifies non-serializable values.

2. **Switch settings logging to structured console by env flag**: Keep current plain format default-compatible, add JSON option.
   - File: `apps/api/config/settings.py`
   - Changes: import `core.logging.JsonLogFormatter` via formatter config path; add `LOG_FORMAT=os.getenv("LOG_FORMAT", "json")`; configure `json` formatter and console handler using JSON when `LOG_FORMAT=json`, plain otherwise. Set named loggers: `core.request`, `core.job`, `core.provider` inherit console level.
   - Acceptance: `LOGGING["handlers"]["console"]["formatter"] == "json"` by default or under `override_settings`/env; existing `LOG_LEVEL` still controls level.

3. **Add request logging middleware**: Log request completed/failed once per request with correlation IDs.
   - File: `apps/api/core/middleware.py`
   - Changes: add `RequestLoggingMiddleware` before `IdempotencyMiddleware` or after auth if user/workspace desired. Generate/read `X-Request-Id`; set `request.request_id`; add response header `X-Request-Id`. Log method, path, status_code, duration_ms, user_id if authenticated, workspace_id from `X-Workspace-Id`/session when available, idempotency_key_present bool. On exception log `request.failed` with same fields and re-raise. Do not log body/query values.
   - Acceptance: test request returns `X-Request-Id`; captured log has event `request.completed`, method/path/status/duration; exception path logs `request.failed` without swallowing error.

4. **Register request middleware**: Wire middleware order.
   - File: `apps/api/config/settings.py`
   - Changes: add `core.middleware.RequestLoggingMiddleware` after `AuthenticationMiddleware` so user exists, before `IdempotencyMiddleware` so idempotency replays also logged.
   - Acceptance: middleware listed in correct order; idempotency tests still pass.

5. **Add job lifecycle logs in shared job transitions**: Centralize job start/success/fail logging.
   - File: `apps/api/core/jobs.py`
   - Changes: add logger `core.job`; log `job.started`, `job.succeeded`, `job.failed` with `job_id`, `job_type`, `provider`, `status`, `workspace_id`, `attempts`, `max_attempts`, `duration_ms` when timestamps available, `meeting_id` from `job.input`, `dead_letter` bool on fail. Do not log `job.input`/`output` whole payload.
   - Acceptance: tests using `assertLogs("core.job")` prove start/success/fail emit JSON-able fields and dead-letter fail logs `status=dead_letter`.

6. **Add task boundary logs**: Log Celery task start/completion/failure where job helper does not cover enough context.
   - File: `apps/api/core/tasks.py`
   - Changes: add logger `core.job`; for each task log `task.started` at function entry and `task.completed` before return only if useful IDs differ from JobRun (`audio_chunk_id`, `summary_id`, `command_id`, `artifact_id`). Log `task.failed` in except blocks with safe error, task name, entity IDs. Avoid duplicate verbose job fields already in `core.jobs`.
   - Acceptance: existing task tests still pass; new focused tests capture one success and one failure log for `transcribe_audio_chunk` or `generate_artifact`.

7. **Add provider health logs**: Log provider circuit checks and health transitions.
   - File: `apps/api/core/provider_health.py`
   - Changes: add logger `core.provider`; log `provider.circuit_open` before raising; log `provider.success` after reset; log `provider.failure` after save with provider, status, failure_count, threshold, cooldown_seconds, circuit_open_until, error truncated.
   - Acceptance: provider foundation tests capture failure/success/circuit-open logs and verify status/failure_count fields.

8. **Add provider call logs**: Log bounded call attempts/results without prompts, audio paths, raw responses, search queries.
   - File: `apps/api/core/providers.py`
   - Changes: add logger `core.provider`; log `provider.call.started` and `provider.call.completed` around public methods `FasterWhisperProvider.transcribe_chunk`, `OllamaProvider.generate`, `SearxngProvider.search`; include provider, model/base_url host only if needed, ok, duration_ms, retry_count/max_retries, status/status_code/result_count. For failures log `provider.call.failed` with truncated error. Do not log prompt, raw, storage_path, query, transcript text, URLs.
   - Acceptance: provider unit tests capture logs and assert sensitive fields absent.

9. **Add tests for structured logging**: Cover utility, middleware, job, provider health, provider call boundaries.
   - File: `apps/api/core/tests/test_structured_logging.py`
   - Changes: new tests using `assertLogs`, `json.loads(record.getMessage())` or formatter direct tests. Patch providers/network where needed. Keep tests deterministic with mocked time if necessary.
   - Acceptance: `python manage.py test core.tests.test_structured_logging core.tests.test_provider_foundation core.tests.test_audio_transcription core.tests.test_provider_jobs` passes.

10. **Regression run**: Verify no existing behavior changed.
   - File: no code file; command target only.
   - Changes: run backend test suite from `apps/api`.
   - Acceptance: `python manage.py test core.tests` passes.

## Files to Modify
- `apps/api/config/settings.py` - structured logging config and request middleware registration.
- `apps/api/core/middleware.py` - `RequestLoggingMiddleware` plus existing idempotency unchanged.
- `apps/api/core/jobs.py` - lifecycle logs for JobRun transitions.
- `apps/api/core/tasks.py` - task boundary logs for Celery tasks.
- `apps/api/core/provider_health.py` - provider circuit/health transition logs.
- `apps/api/core/providers.py` - provider call start/end/failure logs with sensitive-field exclusions.

## New Files
- `apps/api/core/logging.py` - JSON formatter and safe structured logging helpers.
- `apps/api/core/tests/test_structured_logging.py` - focused logging tests.

## Dependencies
- Task 1 before Tasks 2, 3, 5, 6, 7, 8.
- Task 2 before reliable middleware/log capture tests.
- Task 4 depends on Task 3.
- Task 9 depends on Tasks 1-8.
- Task 10 depends on Task 9.

## Risks
- Logging whole payloads can leak prompts, transcript text, audio paths, search queries, URLs, auth/session data. Tests must assert absent sensitive keys.
- Middleware order matters: before auth loses `user_id`; after idempotency misses replay logs. Best placement: after `AuthenticationMiddleware`, before `IdempotencyMiddleware`.
- `assertLogs` captures pre-formatter records; formatter tests must instantiate `JsonLogFormatter` directly or inspect record extras, not assume console output.
- Provider call logs can duplicate provider health logs. Keep call logs operational, health logs state-transition focused.
- `context.md` missing at repo root during planning; plan based on inspected repo files only.
