# Phase 13 Worker Handoff

## Implemented

- Added provider circuit helpers in `apps/api/core/provider_health.py`.
- Added shared job lifecycle helpers in `apps/api/core/jobs.py`.
- Refactored artifact generation to use shared job lifecycle helpers.
- Added Phase 13 foundation tests in `apps/api/core/tests/test_provider_foundation.py`.
- Added named Celery queue routing in `apps/api/config/settings.py`.
- Updated local/prod Compose worker commands to consume `default,stt,llm,research,artifacts,outbox,maintenance`.
- Added optional Redis channel-layer configuration:
  - default remains `CHANNEL_LAYER_BACKEND=memory`
  - Redis mode uses `channels_redis.core.RedisChannelLayer`
- Added `channels-redis` dependency.
- Added faster-whisper audio chunk upload/transcription path:
  - `/api/audio-chunks/`
  - `AudioChunkSerializer`
  - `store_audio_file`
  - `request_audio_transcription`
  - `core.transcribe_audio_chunk`
  - `FasterWhisperProvider`
- Added CPU-safe STT settings and dependencies:
  - `faster-whisper`
  - `ctranslate2`
  - `AUDIO_CHUNK_MAX_BYTES`
  - `STT_MODEL` / `FASTER_WHISPER_MODEL`
  - `FASTER_WHISPER_DEVICE`
  - `FASTER_WHISPER_COMPUTE_TYPE`
  - `FASTER_WHISPER_BEAM_SIZE`
  - `FASTER_WHISPER_LANGUAGE`
- Added audio transcription tests in `apps/api/core/tests/test_audio_transcription.py`.
- Added Ollama generation adapter and async job path:
  - `apps/api/core/llm.py`
  - `OllamaProvider`
  - `/api/meetings/{id}/generate/`
  - `request_llm_generation`
  - `core.generate_with_ollama`
  - `llm` Celery queue route
- Added SearXNG search adapter and async job path:
  - `apps/api/core/search.py`
  - `SearxngProvider`
  - `/api/meetings/{id}/research/`
  - `request_research_search`
  - `core.run_searxng_search`
  - `research` Celery queue route
- Added provider job tests:
  - `apps/api/core/tests/test_ollama_provider.py`
  - `apps/api/core/tests/test_searxng_provider.py`
  - `apps/api/core/tests/test_provider_jobs.py`
- Updated GSD state, roadmap, and release-gate evidence.

## Validation

- `docker compose -f infra/docker/compose.local.yml config --quiet` -> OK
- `docker compose -f infra/docker/compose.prod.yml config --quiet` -> OK
- `python -m py_compile apps/api/core/jobs.py apps/api/core/provider_health.py apps/api/core/services.py apps/api/core/tasks.py apps/api/config/settings.py` -> OK
- Local Django tests with Docker Postgres/Redis:
  - `apps/api/manage.py test core.tests.test_provider_foundation core.tests.test_auth_workspace core.tests.test_meeting_dashboard -v 1 --noinput` -> OK, 19 tests
- Docker no-cache rebuild:
  - `docker compose -f infra/docker/compose.local.yml build --no-cache api worker` -> OK
- Recreated API/worker:
  - `docker compose -f infra/docker/compose.local.yml up -d api worker` -> OK
- Container Django tests:
  - `docker compose -f infra/docker/compose.local.yml exec -T api python manage.py test core.tests.test_provider_foundation core.tests.test_auth_workspace core.tests.test_meeting_dashboard -v 1 --noinput` -> OK, 19 tests
- Migration drift:
  - `docker compose -f infra/docker/compose.local.yml exec -T api python manage.py makemigrations --check --dry-run` -> OK, no changes detected
- Dependency import:
  - `docker compose -f infra/docker/compose.local.yml exec -T api python -c "import channels_redis; print('channels_redis import OK')"` -> OK
- Frontend:
  - `docker compose -f infra/docker/compose.local.yml exec -T web npm run build` -> OK
  - `docker compose -f infra/docker/compose.local.yml exec -T web npm run test:phase12` -> OK
- Release gate:
  - `python scripts/release-gate-smoke.py --compose-file infra/docker/compose.local.yml` -> OK
- Phase 13 audio path local Django tests:
  - `apps/api/manage.py test core.tests.test_audio_transcription -v 1 --noinput` -> OK, 5 tests
- Phase 13 backend regression set:
  - `apps/api/manage.py test core.tests.test_audio_transcription core.tests.test_provider_foundation core.tests.test_auth_workspace core.tests.test_meeting_dashboard -v 1 --noinput` -> OK, 24 tests
- Local py_compile:
  - `python -m py_compile apps/api/core/providers.py apps/api/core/serializers.py apps/api/core/services.py apps/api/core/tasks.py apps/api/core/views.py apps/api/core/urls.py apps/api/config/settings.py` -> OK
- Docker no-cache rebuild after STT dependency changes:
  - `docker compose -f infra/docker/compose.local.yml build --no-cache api worker` -> OK
- Recreated API/worker after rebuild:
  - `docker compose -f infra/docker/compose.local.yml up -d api worker` -> OK
- Container Django tests after rebuild:
  - `docker compose -f infra/docker/compose.local.yml exec -T api python manage.py test core.tests.test_audio_transcription core.tests.test_provider_foundation core.tests.test_auth_workspace core.tests.test_meeting_dashboard -v 1 --noinput` -> OK, 24 tests
- Container dependency import:
  - `docker compose -f infra/docker/compose.local.yml exec -T api python -c "import faster_whisper, ctranslate2, channels_redis; print('runtime imports OK')"` -> OK
- Worker queue inspection:
  - `docker compose -f infra/docker/compose.local.yml exec -T worker celery -A config.celery inspect active_queues --timeout=10` -> OK; includes `stt`, `llm`, `research`, `artifacts`, `outbox`, `maintenance`, `default`
- Frontend:
  - `npm install` in `apps/web` -> OK, 0 vulnerabilities
  - `npm run build` in `apps/web` -> OK
  - `npm run test:phase12` in `apps/web` -> OK
- Release gate after audio path:
  - `python scripts/release-gate-smoke.py --compose-file infra/docker/compose.local.yml` -> OK
- Subagent adapter checks:
  - Worker A added Ollama adapter tests; 5 tests OK.
  - Worker B added SearXNG adapter tests; 5 tests OK.
- Provider integration narrow tests:
  - `apps/api/manage.py test core.tests.test_ollama_provider core.tests.test_searxng_provider core.tests.test_provider_jobs -v 1 --noinput` -> OK, 15 tests
- Phase 13 backend regression set after Ollama/SearXNG:
  - `apps/api/manage.py test core.tests.test_ollama_provider core.tests.test_searxng_provider core.tests.test_provider_jobs core.tests.test_audio_transcription core.tests.test_provider_foundation core.tests.test_auth_workspace core.tests.test_meeting_dashboard -v 1 --noinput` -> OK, 39 tests
- Local py_compile after Ollama/SearXNG:
  - `python -m py_compile apps/api/core/llm.py apps/api/core/search.py apps/api/core/providers.py apps/api/core/services.py apps/api/core/tasks.py apps/api/core/views.py apps/api/config/settings.py` -> OK
- Rebuilt and recreated API/worker after Ollama/SearXNG source changes:
  - `docker compose -f infra/docker/compose.local.yml build api worker` -> OK
  - `docker compose -f infra/docker/compose.local.yml up -d api worker` -> OK
- Container Django tests after Ollama/SearXNG:
  - `docker compose -f infra/docker/compose.local.yml exec -T api python manage.py test core.tests.test_ollama_provider core.tests.test_searxng_provider core.tests.test_provider_jobs core.tests.test_audio_transcription core.tests.test_provider_foundation core.tests.test_auth_workspace core.tests.test_meeting_dashboard -v 1 --noinput` -> OK, 39 tests
- Container dependency/import check after Ollama/SearXNG:
  - `docker compose -f infra/docker/compose.local.yml exec -T api python -c "from core.llm import OllamaGenerationClient; from core.search import SearxngSearchProvider; import faster_whisper, ctranslate2, channels_redis; print('provider runtime imports OK')"` -> OK
- Worker queue inspection after Ollama/SearXNG:
  - `docker compose -f infra/docker/compose.local.yml exec -T worker celery -A config.celery inspect active_queues --timeout=10` -> OK; includes `stt`, `llm`, `research`, `artifacts`, `outbox`, `maintenance`, `default`
- Frontend after Ollama/SearXNG:
  - `npm run build` in `apps/web` -> OK
  - `npm run test:phase12` in `apps/web` -> OK
- Release gate after Ollama/SearXNG:
  - `python scripts/release-gate-smoke.py --compose-file infra/docker/compose.local.yml` -> OK

## Notes

- This phase slice implements the faster-whisper adapter and job path, but release smoke does not run a real model download/inference against sample audio yet.
- Ollama and SearXNG are now real bounded HTTP adapters, but release smoke uses mocked provider responses and does not require live local provider services.
- `CHANNEL_LAYER_BACKEND=redis` is available but not enabled by default in `.env.example`; the current local bridge remains compatible with existing smoke tests.
- Durable outbox dispatcher remains future reliability work.
- Ruff is not available in the local API virtualenv, so no Ruff check was run.

## 13-05 Update

Implemented bounded provider retry coverage:
- Added `PROVIDER_MAX_RETRIES` setting and `.env.example` entry.
- Added separate `STT_PROVIDER_MAX_RETRIES=0` default so CPU STT does not double-load models unless explicitly enabled.
- Added `STT_TASK_SOFT_TIME_LIMIT_SECONDS` / `STT_TASK_TIME_LIMIT_SECONDS` and Celery annotations for STT task bounds.
- Made `record_provider_failure` use configured failure threshold/cooldown by default with minimum clamps.
- Added retry support to Ollama HTTP generation client.
- Added retry support to SearXNG HTTP search client.
- Added opt-in retry support to faster-whisper provider wrapper for transient provider exceptions.
- Added focused retry/config tests for Ollama, SearXNG, faster-whisper, provider settings, and circuit clamp behavior.

Validation:
- `python -m py_compile apps/api/core/provider_health.py apps/api/core/llm.py apps/api/core/search.py apps/api/core/providers.py apps/api/config/settings.py apps/api/core/tests/test_provider_foundation.py apps/api/core/tests/test_ollama_provider.py apps/api/core/tests/test_searxng_provider.py apps/api/core/tests/test_audio_transcription.py` -> OK
- `cd apps/api && .venv/Scripts/python.exe manage.py test core.tests.test_ollama_provider core.tests.test_searxng_provider -v 1 --noinput` -> OK, 12 tests
- Subagent review found no blockers; fixes applied for STT retry CPU safety and circuit setting clamps.
- Full Django DB-backed tests not run locally because Docker Desktop is not running and local `POSTGRES_HOST=db` cannot resolve.
- Pi subagents were launched for 13-05 scout/planner fanout, but async runner stale-reconciled all three as failed before results were written; parent continued with direct inspection and implementation, then ran foreground reviewer fanout successfully.

## 13-06 VPS Smoke and Deployment

Executed after explicit user approval for private VPS deploy/smoke:
- Synced current local Phase 13 code to `/opt/khanect/infra/meeting-ai` while preserving `.env`.
- Backup created under `/opt/khanect/backups/meeting-ai-before-phase13-20260516-134147.tgz`.
- Rebuilt/recreated private API/worker stack with ports still bound to localhost.
- Ran migrations; `core.0002_idempotency_scope` applied.
- DB-backed provider regression tests:
  - `docker compose -f infra/docker/compose.prod.yml exec -T api python manage.py test core.tests.test_provider_foundation core.tests.test_ollama_provider core.tests.test_searxng_provider core.tests.test_audio_transcription core.tests.test_provider_jobs -v 1 --noinput` -> OK, 31 tests
- Provider resource smoke:
  - Settings resolved: `tiny.en`, CPU, INT8, provider timeout 30s, HTTP retries 1, STT retries 0.
  - `faster_whisper` + `ctranslate2` imports OK.
  - Real faster-whisper `tiny.en` CPU INT8 silent WAV inference OK in 5.90s; no transcript text expected from silence.
  - Ollama adapter degraded safely because `ollama` host/service is absent: DNS failure returned `ok=False`, `status=degraded`.
  - SearXNG adapter degraded safely because `searxng` host/service is absent: DNS failure returned `ok=False`, `status=degraded`, `result_count=0`.
  - Post-smoke resources: ~4.9GiB RAM available, 59GiB disk available.
- Worker queue inspection OK: worker consumes `default`, `stt`, `llm`, `research`, `artifacts`, `outbox`, `maintenance`.
- Release gate on VPS after deploy:
  - `python3 scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml` -> OK.

## Recommended Next Step

Phase 13 complete. Confirm GSD transition to Phase 14, then start `14-01`: decision/action data structures.
