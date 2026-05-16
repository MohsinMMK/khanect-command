# Meta-prompt: Phase 15 15-01 structured request/job/provider logging

## Goal

Implement structured logging for backend request lifecycle, job lifecycle, and provider health/circuit events. Preserve current API/job behavior. Add focused tests proving logs are structured and safe.

## Context/evidence

Read `docs/history/v1.1/phase15/context.md` first. Key facts:

- `structlog>=25.0,<26.0` already exists in `apps/api/pyproject.toml`; no current `structlog` or app logger usage under `apps/api`.
- Current logging config is plain text only: `apps/api/config/settings.py:85-91`.
- Only custom middleware is `IdempotencyMiddleware`: `apps/api/core/middleware.py:15-75`. It already computes idempotency scope and active workspace; no request ID/logging middleware exists.
- `JobRun` and `ProviderHealth` schemas: `apps/api/core/models.py:288-321`.
- Central job transition hooks: `apps/api/core/jobs.py:start_job`, `succeed_job`, `fail_job` lines 12-32.
- Central provider hooks: `apps/api/core/provider_health.py:assert_provider_available`, `record_provider_success`, `record_provider_failure` lines 15-54.
- Task entry points: `apps/api/core/tasks.py` functions `transcribe_audio_chunk`, `generate_with_ollama`, `process_meeting_command`, `update_meeting_summary`, `run_searxng_search`, `generate_artifact`.
- Job creation/enqueue points: `apps/api/core/services.py` functions `request_meeting_command`, `request_summary_update`, `request_artifact`, `request_audio_transcription`, `request_llm_generation`, `request_research_search`.
- Existing tests to extend: `test_provider_foundation.py`, `test_provider_jobs.py`, `test_audio_transcription.py`, possibly new `test_structured_logging.py`.

## Success criteria

- Backend emits JSON/structured logs through configured logging stack.
- Request logs include at least: event name, request_id, method, path, status_code, duration_ms, user_id when authenticated, workspace id when known, idempotency key presence/scope indicator without body.
- Response includes stable `X-Request-Id`; incoming `X-Request-Id` accepted if sane, otherwise generated.
- Job lifecycle logs include at least: event name, job_id, job_type, provider, workspace_id, status, attempts, max_attempts, meeting_id when present.
- Provider logs include at least: event name, provider, status, failure_count, circuit_open_until when set, truncated/sanitized error on failure.
- No logs include request body, uploaded file bytes, transcript text, full prompt text, full command text, or provider output text.
- Existing tests still pass; new tests cover request/job/provider logging.

## Hard constraints

- Do not replace persisted state/outbox with logs. Keep `JobRun`, `ProviderHealth`, `OutboxEvent` behavior unchanged.
- Do not add paid/external logging service dependency.
- Do not log secrets or raw user content.
- Avoid model/migration changes unless explicit requirement emerges; log-only correlation is enough for 15-01 unless acceptance says persistence required.

## Suggested approach

1. Configure `structlog` in `apps/api/config/settings.py` with JSON renderer for console logs and existing `LOG_LEVEL` env.
2. Add small helper module, e.g. `apps/api/core/logging.py` or `apps/api/core/observability.py`, for request-id contextvars, safe truncation/redaction, and common field extraction.
3. Add `RequestLoggingMiddleware` in `apps/api/core/middleware.py` and register it in `MIDDLEWARE` after auth and before `IdempotencyMiddleware`.
4. Add job transition logs in `apps/api/core/jobs.py` central helpers.
5. Add provider health logs in `apps/api/core/provider_health.py` central helpers.
6. Add minimal task-boundary logs only if needed for task ID/queue context; do not duplicate full success/failure logs already covered by job/provider hooks.
7. Add tests. Prefer deterministic request ID via incoming `HTTP_X_REQUEST_ID`.

## Validation

Run targeted backend tests:

```bash
cd apps/api && python manage.py test core.tests.test_provider_foundation core.tests.test_provider_jobs core.tests.test_audio_transcription
```

Run logging tests added for 15-01, likely:

```bash
cd apps/api && python manage.py test core.tests.test_structured_logging
```

If time, run full backend suite:

```bash
cd apps/api && python manage.py test core.tests
```

## Stop/escalation rules

- Stop and ask if requirement demands persistent request/job correlation fields; that implies migration and schema/API decisions.
- Stop and ask before adding external observability services, network exporters, or secret-bearing config.
- Enough evidence when structured request, job, provider logs are tested and existing state/event tests pass.

## Resolved assumptions

- Phase 15 15-01 means stdout JSON structured logs, not DB audit log.
- `structlog` should be used because dependency already present.
- Request ID response header is acceptable non-breaking API addition.
- Sensitive meeting content must stay out of logs by default.
