# Phase 15 15-01 context: structured request/job/provider logging

## Current state

No structured app logging exists yet. `structlog>=25.0,<26.0` already dependency in `apps/api/pyproject.toml`, but codebase has no `structlog`, `logging.getLogger`, or `logger.*` usage under `apps/api`.

### Settings

`apps/api/config/settings.py:85-91`
```py
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"plain": {"format": "%(asctime)s %(levelname)s %(name)s %(message)s"}},
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "plain"}},
    "root": {"handlers": ["console"], "level": os.getenv("LOG_LEVEL", "INFO")},
}
```

`apps/api/config/settings.py:93-107`
- Celery Redis broker/result backend configured.
- Named queues exist: `artifacts`, `llm`, `maintenance`, `research`, `stt`.
- `CELERY_TASK_TRACK_STARTED=True`, `CELERY_TASK_ACKS_LATE=True`, prefetch 1.

`apps/api/config/settings.py:109-115`
- Provider thresholds/timeouts configurable via env.
- STT/command task soft/time limits configured later in `CELERY_TASK_ANNOTATIONS`.

### Middleware

`apps/api/core/middleware.py:15-75`
- Only custom middleware: `IdempotencyMiddleware`.
- Handles mutating requests with `Idempotency-Key`.
- Scope: key + authenticated user + active workspace + method + path.
- Replays JSON response if stored, rejects body mismatch or in-progress duplicate.
- No request ID/correlation ID middleware exists.
- No request start/finish/error logging exists.
- Middleware order in `settings.py:21-31`: security, whitenoise, sessions, common, csrf, auth, `core.middleware.IdempotencyMiddleware`, messages, clickjacking.

Important lines:
- `middleware.py:25-33`: reads idempotency key, request body hash.
- `middleware.py:34-40`: scope fields useful for structured request log.
- `middleware.py:61-69`: response captured after view.
- `middleware.py:71-75`: active workspace lookup.

### Models

`apps/api/core/models.py:288-321`
- `JobRun`: UUID PK, nullable workspace, `job_type`, `status`, `provider`, `attempts`, `max_attempts`, JSON `input`/`output`, `last_error`, timestamps.
- `ProviderHealth`: unique `provider`, `status`, `failure_count`, `circuit_open_until`, `last_error`, `checked_at`.
- No `request_id`, `correlation_id`, or structured log table. Logging likely stdout JSON only.

### Job lifecycle helpers

`apps/api/core/jobs.py:12-32`
- `start_job(job)`: sets running, started_at, increments attempts.
- `succeed_job(job, output=...)`: sets succeeded, output, finished_at.
- `fail_job(job, error, event_type=None)`: sets failed/dead_letter based on attempts vs max_attempts, stores truncated error, finished_at.

`apps/api/core/jobs.py:33-45+`
- Optional outbox event emitted only when caller passes `event_type`.
- No logging in lifecycle helper today. Good central hook for job state logs.

### Provider health helpers

`apps/api/core/provider_health.py:15-20`
- `assert_provider_available(provider)`: raises `ProviderCircuitOpen` if circuit open.

`apps/api/core/provider_health.py:23-31`
- `record_provider_success(provider)`: resets failure state.

`apps/api/core/provider_health.py:34-54`
- `record_provider_failure(provider, error, failure_threshold=None, cooldown_seconds=None)`: increments failure count, marks degraded/down, opens circuit at threshold, truncates error.

No provider logs today. Best central hooks for provider success/failure/circuit-open logs.

### Task entry points needing job/provider logs

`apps/api/core/tasks.py`
- `transcribe_audio_chunk(audio_chunk_id, job_id=None)` lines 21-89
  - Provider: `faster-whisper`.
  - Starts job line 26.
  - `assert_provider_available` line 28.
  - Provider call line 29.
  - Success health/job/event lines 49-65.
  - Failure health/job/event lines 73-88.
- `generate_with_ollama(job_id)` lines 92-134
  - Provider: `ollama`.
  - Starts job line 95.
  - Provider call line 99.
  - Success lines 108-116.
  - Failure lines 120-132.
- `process_meeting_command(command_id, job_id=None)` lines 137-219
  - Provider/job_type: `local-command-router` via service.
  - Starts job line 147.
  - No external provider health.
  - Handles child job requests for summary/research/artifact lines 163-184.
  - Failure lines 202-218.
- `update_meeting_summary(summary_id, job_id=None)` lines 221-302
  - Provider: `ollama`.
  - Starts job line 228.
  - Provider call line 238.
  - Success health/job/event lines 268-277.
  - Failure health/job/event lines 284-301.
- `run_searxng_search(job_id)` lines 305-347
  - Provider: `searxng`.
  - Starts job line 308.
  - Provider call line 313.
  - Success lines 321-329.
  - Failure lines 333-345.
- `generate_artifact(artifact_id, job_id=None)` lines 350-392
  - Provider/job_type: `local-template` via service.
  - Starts job line 355.
  - No provider health.
  - Failure lines 371-390.

Risk: adding logs in every task duplicates context extraction. Prefer central logs in `jobs.py` for job transitions plus provider logs in `provider_health.py`, then task-specific logs only for task boundary if needed.

### Request/job creation service points

`apps/api/core/services.py`
- `request_meeting_command(...)` lines 100-133: creates `JobRun` with `provider="local-command-router"`, emits `meeting.command.queued`, enqueues `process_meeting_command.apply_async(..., queue="llm")` on commit.
- `request_summary_update(...)` lines 173-210: creates `JobRun` provider `ollama`, emits `meeting.summary.queued`, enqueues `update_meeting_summary` on commit.
- `request_artifact(artifact)` lines 354-373: creates `JobRun` provider `local-template`, emits `artifact.queued`, calls `generate_artifact.delay(...)` (not explicit queue, but route exists).
- `request_audio_transcription(audio_chunk)` lines 395-417: creates `JobRun` provider `faster-whisper`, emits `audio_chunk.queued`, enqueues on `stt`.
- `request_llm_generation(...)` lines 420-437: creates `JobRun` provider `ollama`, emits `llm.queued`, enqueues on `llm`.
- `request_research_search(...)` lines 440-456: creates `JobRun` provider `searxng`, emits `research.queued`, enqueues on `research`.

Likely need log at job request/enqueue points, but be careful with transaction boundaries. For on_commit cases, log queued before commit may describe job that could roll back. If logging job-created inside transaction, include status `queued`; avoid claiming task enqueued until on_commit callback runs.

### Views/API surfaces

`apps/api/core/views.py:427-443`
- `JobRunViewSet`: read-only, workspace-scoped.
- `ProviderHealthViewSet`: read-only, authenticated.

`apps/api/core/views.py:218-235`
- Meeting snapshot includes `jobs` by `JobRun.input__meeting_id`.

Structured logging likely should not alter API response schema unless phase explicitly requires request ID response header. If adding request ID header, tests may need update/add.

## Existing tests relevant to logging work

### Provider foundation
`apps/api/core/tests/test_provider_foundation.py`
- Settings route assertions lines 14-31.
- Provider health circuit tests lines 35-89.
- Job lifecycle tests lines 91-124.

Good place for new tests:
- `assertLogs`/JSON parse for `start_job`, `succeed_job`, `fail_job`.
- `record_provider_success/failure` logs structured fields.
- `assert_provider_available` circuit-open log if desired.

### Provider jobs
`apps/api/core/tests/test_provider_jobs.py`
- Endpoint queue tests lines 27-66.
- Task success/failure behavior lines 75-115.

Good place for task-level log assertions if implementing logs at task boundary.

### Audio transcription
`apps/api/core/tests/test_audio_transcription.py`
- API upload queues STT job lines 34-51.
- STT success/failure task tests lines 96-139.

Good place to validate provider/job logs include `audio_chunk_id`, `meeting_id`, `job_id`, provider.

### Command/summary/intelligence tests
- `test_command_workflow.py`: command jobs and child jobs; idempotency of completed unsupported command.
- `test_summary_workflow.py`: summary task success/failure/circuit-open/mismatched job id.
- `test_intelligence_workflows.py`: snapshot visibility for jobs/events.

Avoid breaking existing behavior; logging should be side-effect-only.

## Gaps vs Phase 15 15-01 likely goal

1. `structlog` dependency present but unused.
2. `LOGGING` emits plain text, not JSON.
3. No request ID/correlation ID generation, propagation, or response header.
4. No request logs for method/path/status/duration/user/workspace/idempotency key.
5. No central job transition logs.
6. No provider health structured logs.
7. Celery tasks lack bound task context (`self.request.id`, retries, queue) because decorators are not `bind=True`.
8. JobRun model has no correlation fields; if persistence required, migration needed. If log-only correlation sufficient, avoid schema change.
9. Sensitive data risk: `JobRun.input` contains prompts, command text, research query. Request bodies may contain uploaded files/prompts. Structured logs must not dump bodies or full prompts by default.
10. Tests have no logging coverage today.

## Likely implementation approach

High-value minimal path:
1. Configure `structlog` JSON logging in `settings.py`, using stdlib logging bridge. Keep `LOG_LEVEL` env.
2. Add small logging utility module, likely `apps/api/core/logging.py` or `core/observability.py`, with:
   - request ID contextvars helpers,
   - safe field redaction/truncation,
   - common logger getter or bound logger helpers.
3. Add request logging middleware, likely `RequestLoggingMiddleware`, before/around idempotency after auth if user/workspace wanted. It should:
   - accept `X-Request-Id` if sane else generate UUID,
   - bind `request_id`, method, path, user_id if auth, workspace id from `X-Workspace-Id`/session if available,
   - log `request_started` and `request_finished` with status + duration_ms,
   - log exceptions with `request_failed`, then re-raise,
   - set `X-Request-Id` response header.
4. Add logs in `jobs.py` central lifecycle helpers:
   - `job_started`, `job_succeeded`, `job_failed` / `job_dead_lettered`.
   - Include job_id, job_type, provider, workspace_id, attempts, max_attempts, meeting_id from `job.input`.
   - Do not include full `input` or `output`; maybe include safe keys only.
5. Add logs in `provider_health.py`:
   - `provider_circuit_open`, `provider_success`, `provider_failure`.
   - Include provider, status, failure_count, threshold/cooldown, circuit_open_until.
6. Optional task boundary logs in `tasks.py` if acceptance requires task-level context: `task_started/task_completed/task_failed`, include celery task id only if tasks are bound or use `current_task`.
7. Add focused tests. Use `override_settings(LOGGING=...)` or `assertLogs` depending on chosen config. If structlog JSON formatter used globally, tests can parse log output from a stream or assert mocked logger calls.

## Risks/constraints

- Keep “Data first. Events second. AI third. UI honest.” Logging cannot replace persisted `OutboxEvent` or `JobRun` state.
- CPU VPS/log volume: request logs OK, avoid verbose provider outputs and model text.
- Privacy: never log request body, prompt text, transcript text, uploaded file content, or full provider error with secrets. Existing `last_error` may be logged; safer truncate/sanitize.
- Middleware ordering matters: if before auth, no user/workspace; if after auth, can bind user and active workspace. Current idempotency after auth. Place request logging after auth and before idempotency to see idempotency behavior and user.
- Tests may need deterministic request ID header; allow incoming `X-Request-Id`.
- Existing tests assume plain API behavior; adding response header should not break.
- No web research needed: `structlog` already pinned and local patterns enough.

## Validation path

Targeted tests after implementation:
- `cd apps/api && python manage.py test core.tests.test_provider_foundation core.tests.test_provider_jobs core.tests.test_audio_transcription`
- Add/run new logging tests, likely `core.tests.test_structured_logging`.
- Full backend test suite if time: `cd apps/api && python manage.py test core.tests`.

Expected new test assertions:
- Request with `HTTP_X_REQUEST_ID="test-request-id"` returns `X-Request-Id` and logs JSON containing request_id/method/path/status/duration_ms.
- `start_job/succeed_job/fail_job` produce structured events with job_id/job_type/provider/workspace/status.
- `record_provider_failure` logs degraded/down and circuit metadata.
- Circuit open path logs provider unavailable without provider call (summary existing test has circuit-open setup).
