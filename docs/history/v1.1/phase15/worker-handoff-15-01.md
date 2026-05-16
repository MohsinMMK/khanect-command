# Phase 15 15-01 Worker Handoff

## Implemented

- Added structured JSON logging helpers in `apps/api/core/logging.py`:
  - `JsonLogFormatter`
  - `emit_structured()`
  - `sanitize_log_value()`
  - `safe_error()`
  - sensitive key/pattern redaction for prompt/query/body/raw/storage paths/tokens
- Switched Django console logging to JSON formatter by default via `LOG_FORMAT=json` fallback.
- Added `RequestLoggingMiddleware`:
  - request id generation/propagation
  - `X-Request-Id` response header
  - request completion/failure structured logs
  - method/path/status/user/workspace/idempotency/duration fields
- Added job lifecycle logs in `apps/api/core/jobs.py`:
  - `job.started`
  - `job.succeeded`
  - `job.failed`
  - includes job/workspace/meeting/provider/status/attempt/dead_letter/duration fields
- Added provider health logs in `apps/api/core/provider_health.py`:
  - `provider.success`
  - `provider.failure`
  - `provider.circuit_open`
- Added provider call boundary logs in `apps/api/core/providers.py`:
  - faster-whisper transcribe start/completed/failed
  - Ollama generate start/completed/failed
  - SearXNG search start/completed/failed
  - avoids prompt/query/raw/audio path in logs
- Added Celery task boundary signal logs in `apps/api/core/tasks.py`:
  - `task.started`
  - `task.completed`
  - `task.failed`
- Added `apps/api/core/tests/test_structured_logging.py`.
- Updated `scripts/release-gate-smoke.py` to ignore app log JSON lines when extracting smoke-check result JSON.

## Validation

Local:
- `python -m py_compile apps/api/core/logging.py apps/api/core/middleware.py apps/api/core/jobs.py apps/api/core/provider_health.py apps/api/core/providers.py apps/api/core/tasks.py apps/api/core/tests/test_structured_logging.py scripts/release-gate-smoke.py` -> OK
- `cd apps/web && npm run test:phase12` -> OK

VPS after explicit approval:
- Synced code to `/opt/khanect/infra/meeting-ai`.
- Backup created: `/opt/khanect/backups/meeting-ai-before-phase15-01-20260516-163324.tgz`.
- Rebuilt/recreated `api`, `worker`, `web`; ports remain localhost-bound.
- First VPS run found formatter test issue; fixed.
- Second VPS run found release-gate JSON extraction issue due structured app logs; fixed.
- Final backend validation:
  - `docker compose -f infra/docker/compose.prod.yml exec -T api python manage.py test core.tests.test_structured_logging core.tests.test_provider_foundation core.tests.test_provider_jobs core.tests.test_audio_transcription -v 1 --noinput`
  - Result: `Ran 25 tests in 11.546s OK`
- Final frontend validation:
  - `docker compose -f infra/docker/compose.prod.yml exec -T web npm run test:phase12`
  - Result: `phase12 reducer smoke OK`
- Release gate:
  - `python3 scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml`
  - Result: OK
- Services healthy/private: API healthy on `127.0.0.1:8000`, web on `127.0.0.1:5173`, db/redis healthy, worker running.

## Subagents

- Planner produced `docs/history/v1.1/phase15/phase-15-15-01-structured-logging-plan.md`.
- Context-builder produced `docs/history/v1.1/phase15/context.md` and `docs/history/v1.1/phase15/meta-prompt.md`.
- Reviewers found blockers around assertLogs formatting, missing task boundary logs, missing job fields, and sensitive error leakage risk.
- All reviewer blockers fixed.
- Final reviewer returned no blockers.

## Recommended Next Step

Proceed to Phase 15 `15-02`: enhanced health/status endpoint.
