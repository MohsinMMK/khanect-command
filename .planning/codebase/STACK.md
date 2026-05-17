# Technology Stack

**Analysis Date:** 2026-05-16

## Languages

**Primary:**
- Python 3.12 - Django API, Celery workers, provider adapters, tests in `apps/api/`.
- TypeScript - React/Vite frontend in `apps/web/src/`.

**Secondary:**
- Shell - local checks and VPS backup scripts in `scripts/`.
- YAML - Docker Compose service definitions in `infra/docker/`.

## Runtime

**Environment:**
- Python `>=3.12,<3.13` from `apps/api/pyproject.toml`.
- Browser runtime for React client.
- Node.js/npm runtime for Vite build and TypeScript test script; no explicit `engines` field in `apps/web/package.json`.
- Docker Compose runtime for local/prod service orchestration.

**Package Manager:**
- Python packaging via `pyproject.toml`; local virtualenv exists at `apps/api/.venv/`.
- npm for frontend; lockfile present at `apps/web/package-lock.json`.

## Frameworks

**Backend Core:**
- Django `>=5.2,<5.3` - API application, admin, ORM, auth/session handling.
- Django REST Framework `>=3.16,<3.17` - serializers, viewsets, routers in `apps/api/core/`.
- Channels/Daphne `>=4.2,<4.3` - WebSocket meeting updates via `apps/api/config/asgi.py` and `apps/api/core/consumers.py`.
- Celery `>=5.5,<5.6` - async workers routed by queue in `apps/api/config/settings.py`.

**Frontend Core:**
- React latest - UI components in `apps/web/src/components/`.
- Vite latest - dev server/build config in `apps/web/vite.config.ts`.
- TypeScript latest - strict compiler config in `apps/web/tsconfig.json`.

**AI/Data:**
- `faster-whisper>=1.2,<1.3` + `ctranslate2>=4.7,<4.8` - CPU STT provider.
- Ollama REST client implemented in `apps/api/core/llm.py`.
- `pgvector>=0.4,<0.5` - vector fields for context chunks.
- SearXNG REST client implemented in `apps/api/core/search.py`.

**Testing/Quality:**
- `pytest>=8.4,<9.0` and `pytest-django>=4.11,<5.0` - backend tests in `apps/api/core/tests/`.
- `ruff>=0.12,<0.13` - Python lint target configured in `apps/api/pyproject.toml`.
- `tsx` - frontend smoke/reducer test runner via `npm run test:phase12`.

## Key Dependencies

**Critical:**
- `psycopg[binary,pool]>=3.2,<3.3` - PostgreSQL access from Django.
- `channels-redis>=4.2,<4.3` - optional Redis channel layer when `CHANNEL_LAYER_BACKEND=redis`.
- `celery[redis]>=5.5,<5.6` - Redis broker/result backend for async work.
- `whitenoise>=6.9,<7.0` - static serving middleware in `apps/api/config/settings.py`.
- `structlog>=25.0,<26.0` - structured log support alongside custom JSON formatter.
- `uvicorn[standard]>=0.35,<0.36` - ASGI server dependency.
- `lucide-react` - frontend icons in `apps/web/src/main.tsx` and `apps/web/src/components/MeetingList.tsx`.
- `ws` - frontend package available for smoke/websocket-related tooling.

**Infrastructure:**
- PostgreSQL 16 with pgvector image `pgvector/pgvector:pg16` in `infra/docker/compose.local.yml` and `infra/docker/compose.prod.yml`.
- Redis `7.4-alpine` for Celery, cache-like coordination, and optional Channels.
- Dockerfiles: `infra/docker/api.Dockerfile` and `infra/docker/web.Dockerfile`.

## Configuration

**Environment:**
- Example config in `.env.example`; production placeholders included but real `.env` must stay uncommitted.
- Backend reads env vars in `apps/api/config/settings.py` with helpers `env_bool`, `env_csv`, `env_int`.
- Main env surfaces: `POSTGRES_*`, `REDIS_URL`, `CELERY_*`, `CHANNEL_LAYER_BACKEND`, `STT_*`, `OLLAMA_*`, `SEARXNG_*`, security cookie/CSRF flags.

**Build:**
- Backend package/test config: `apps/api/pyproject.toml`.
- Frontend package/build config: `apps/web/package.json`, `apps/web/vite.config.ts`, `apps/web/tsconfig.json`.
- Compose configs: `infra/docker/compose.local.yml`, `infra/docker/compose.prod.yml`.

## Platform Requirements

**Development:**
- Docker for PostgreSQL/Redis services.
- Python 3.12 and Node/npm.
- Local dev runs API and web with `.env.example` defaults; frontend proxies `/api` and `/ws` to `api:8000`.

**Production:**
- Target platform: Hostinger VPS, Docker Compose project under `/opt/khanect/projects/command`.
- Active Compose project: `khanect-command`.
- CPU-only budget: faster-whisper INT8, small Ollama models, async Celery work.
- `compose.prod.yml` binds API to `127.0.0.1:8000`; Caddy exposes only `command.khanect.com` and blocks public `/api/status/`.

---

*Stack analysis: 2026-05-16*
*Update after major dependency changes*
