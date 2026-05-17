# External Integrations

**Analysis Date:** 2026-05-16

## APIs & External Services

**Local LLM Provider:**
- Ollama - meeting summaries, command processing, generic generation jobs.
  - Client: custom urllib client in `apps/api/core/llm.py` and wrapper in `apps/api/core/providers.py`.
  - Auth: none shown; endpoint configured by `OLLAMA_BASE_URL` and model by `OLLAMA_MODEL` / `LLM_MODEL`.
  - Defaults: `qwen3:1.7b`, small CPU-friendly model.
  - Failure handling: circuit breaker functions in `apps/api/core/provider_health.py`, provider health rows in `ProviderHealth`.

**Speech-to-Text Provider:**
- faster-whisper - transcribes uploaded audio chunks asynchronously.
  - Client: `FasterWhisperProvider` in `apps/api/core/providers.py`.
  - Config: `STT_MODEL`, `FASTER_WHISPER_DEVICE`, `FASTER_WHISPER_COMPUTE_TYPE`, `FASTER_WHISPER_LANGUAGE`, `FASTER_WHISPER_BEAM_SIZE`.
  - Default: CPU `tiny.en`, INT8, beam size 1.
  - Queue: `stt` via `transcribe_audio_chunk` in `apps/api/core/tasks.py`.

**Search Provider:**
- SearXNG - research/search tasks.
  - Client: `SearxngSearchProvider` in `apps/api/core/search.py`; wrapper in `apps/api/core/providers.py`.
  - Config: `SEARXNG_BASE_URL`, `SEARXNG_MAX_RESULTS`, `SEARXNG_LANGUAGE`.
  - Queue: `research` via `run_searxng_search` in `apps/api/core/tasks.py`.

## Data Storage

**Databases:**
- PostgreSQL 16 + pgvector - primary relational/vector store.
  - Docker image: `pgvector/pgvector:pg16` in `infra/docker/compose.local.yml` and `infra/docker/compose.prod.yml`.
  - Connection env: `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST`, `POSTGRES_PORT`.
  - Django config: `DATABASES` in `apps/api/config/settings.py`.
  - Migrations: `apps/api/core/migrations/`.
  - Vector support: `pgvector.django` imported by `apps/api/core/models.py` migrations.

**File Storage:**
- Local/media filesystem through Django `MEDIA_ROOT`.
  - Audio chunks stored before STT by `store_audio_file` in `apps/api/core/services.py`.
  - Model: `AudioChunk` in `apps/api/core/models.py`.
  - No S3/object-store integration currently present.

**Caching / Queue Backend:**
- Redis 7.4 - Celery broker/result backend and optional Channels layer.
  - Docker image: `redis:7.4-alpine` in Compose.
  - Connection env: `REDIS_URL`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND`.
  - Channel layer switch: `CHANNEL_LAYER_BACKEND=redis` in `apps/api/config/settings.py`; default local example uses memory.

## Authentication & Identity

**Auth Provider:**
- Django built-in session authentication.
  - Endpoints: `auth/csrf`, `auth/session`, `auth/login`, `auth/logout` in `apps/api/core/urls.py` and `apps/api/core/views.py`.
  - Frontend client: `getCsrf`, `getSession`, `login`, `logout` in `apps/web/src/api.ts`.
  - Token storage: session cookie + CSRF cookie; no JWT/OAuth provider found.
  - Workspace access enforced by owner/active workspace patterns in viewsets.

**OAuth Integrations:**
- None currently implemented.

## Monitoring & Observability

**Health/Status:**
- API health endpoint: `/api/health/` from `apps/api/core/views.py`.
- Status endpoint: `/api/status/` using logic in `apps/api/core/status.py`.
- Provider status: `ProviderHealthViewSet` and `ProviderHealth` model.
- Celery maintenance probe: `health_probe` routed to `maintenance` queue.

**Logging:**
- stdout/stderr JSON/plain logging configured in `apps/api/config/settings.py`.
- Custom formatter and helpers in `apps/api/core/logging.py`.
- Request logging middleware in `apps/api/core/middleware.py`.
- No Sentry/Datadog/hosted logging SDK found.

## CI/CD & Deployment

**Hosting:**
- Target: Docker Compose on Hostinger VPS.
  - Production Compose: `infra/docker/compose.prod.yml`.
  - API prod binding: `127.0.0.1:8000:8000`; Caddy proxies public `/api/*` and `/ws/*` for `command.khanect.com`.
  - Public `/api/status*` is blocked at Caddy with HTTP 403; `/api/health/` is public.
  - Deployment path: `/opt/khanect/projects/command`.
  - Compose project: `khanect-command`.

**CI Pipeline:**
- No `.github/workflows/` found in top-level tree during mapping.
- Release smoke gate script: `scripts/release-gate-smoke.py`.
- Local check script: `scripts/check-local.sh`.

## Environment Configuration

**Development:**
- Base example: `.env.example`.
- Local Compose: `infra/docker/compose.local.yml`.
- Frontend dev proxy: `/api` and `/ws` target `api:8000` in `apps/web/vite.config.ts`.
- Required local services: PostgreSQL, Redis, API, worker, web.

**Production:**
- Compose reads `.env.example` and optional `.env` in `infra/docker/compose.prod.yml`.
- Security-related env placeholders in `.env.example`: `DJANGO_DEBUG=0`, `DJANGO_ALLOWED_HOSTS`, `DJANGO_CSRF_TRUSTED_ORIGINS`, secure cookie flags, SSL proxy flags, HSTS flags.
- Public beta exposure for `command.khanect.com` is approved/executed. Further DNS/proxy/firewall/TLS/Caddy/Compose public-binding changes still require explicit packet approval.

## Webhooks & Callbacks

**Incoming:**
- No third-party incoming webhook endpoints found.
- WebSocket endpoint exists for meeting updates via `apps/api/core/routing.py` and `apps/api/core/consumers.py`.

**Outgoing:**
- No external outgoing webhooks found.
- Internal outbox events publish to Channels groups after DB commit via `publish_event_after_commit` in `apps/api/core/services.py`.

---

*Integration audit: 2026-05-16*
*Update when adding/removing external services*
