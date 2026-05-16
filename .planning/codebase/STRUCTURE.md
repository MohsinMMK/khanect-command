# Codebase Structure

**Analysis Date:** 2026-05-16

## Directory Layout

```text
Khanect Command/
├── apps/                      # Application code
│   ├── api/                   # Django API and Celery worker code
│   │   ├── config/            # Django project settings, ASGI/WSGI, Celery, root URLs
│   │   └── core/              # Domain app: models, views, services, tasks, providers, tests
│   └── web/                   # React/Vite frontend
│       └── src/               # API client, reducer, websocket client, components
├── infra/                     # Docker deployment assets
│   └── docker/                # Compose files and Dockerfiles
├── scripts/                   # Local check, release gate, backup scripts
├── docs/                      # Product, architecture, operations, implementation docs
├── logs/                      # Local/archive logs
├── .planning/                 # GSD planning state, roadmaps, milestones, codebase map
├── .ultraplan/                # Ultraplan discovery/audit state
├── .pi/                       # Pi/GSD agents, templates, workflows, taskplane config
├── .env.example               # Example local/prod env variables, no real secrets
├── README.md                  # Quick start and stack overview
└── AGENTS.md                  # Repo-specific agent rules and VPS safety context
```

## Directory Purposes

**`apps/api/`:**
- Purpose: Backend Django application and Celery worker.
- Contains: `manage.py`, `pyproject.toml`, `config/`, `core/`, `.venv/`, pytest cache.
- Key files: `apps/api/manage.py`, `apps/api/pyproject.toml`.
- Subdirectories: `config/` for project-level settings; `core/` for domain code.

**`apps/api/config/`:**
- Purpose: Django project configuration.
- Contains: settings, ASGI/WSGI, Celery app, root URLs.
- Key files: `apps/api/config/settings.py`, `apps/api/config/asgi.py`, `apps/api/config/celery.py`, `apps/api/config/urls.py`.

**`apps/api/core/`:**
- Purpose: Main backend domain app.
- Contains: models, serializers, views, services, tasks, providers, tests, migrations.
- Key files: `apps/api/core/models.py`, `apps/api/core/views.py`, `apps/api/core/services.py`, `apps/api/core/tasks.py`, `apps/api/core/middleware.py`.
- Subdirectories: `migrations/`, `tests/`, `management/commands/`.

**`apps/api/core/tests/`:**
- Purpose: Backend pytest suite.
- Contains: feature/regression tests for auth/workspace, audio transcription, commands, health/status, providers, summaries, structured logging.
- Key files: `apps/api/core/tests/test_audio_transcription.py`, `apps/api/core/tests/test_auth_workspace.py`, `apps/api/core/tests/test_command_workflow.py`, `apps/api/core/tests/test_health_status.py`.

**`apps/web/`:**
- Purpose: Frontend React/Vite application.
- Contains: `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/`.
- Key files: `apps/web/src/main.tsx`, `apps/web/src/api.ts`, `apps/web/src/meetingReducer.ts`, `apps/web/src/meetingSocket.ts`.

**`apps/web/src/components/`:**
- Purpose: UI components for meeting workflow.
- Contains: React `.tsx` components.
- Key files: `apps/web/src/components/MeetingDashboard.tsx`, `MeetingList.tsx`, `TranscriptPanel.tsx`, `ArtifactPanel.tsx`, `CommandPanel.tsx`, `JobStatusPanel.tsx`, `ActivityFeed.tsx`.

**`infra/docker/`:**
- Purpose: Local and production container definitions.
- Contains: Dockerfiles and Compose files.
- Key files: `infra/docker/compose.local.yml`, `infra/docker/compose.prod.yml`, `infra/docker/api.Dockerfile`, `infra/docker/web.Dockerfile`.

**`scripts/`:**
- Purpose: Developer/operations automation.
- Contains: shell and Python scripts.
- Key files: `scripts/check-local.sh`, `scripts/release-gate-smoke.py`, `scripts/vps-backup.sh`.

**`docs/`:**
- Purpose: Product and architecture reference material.
- Contains: `product/`, `architecture/`, `implementation/`, `operations/`, `history/`.
- Key files: `docs/product/PRD.md`, `docs/architecture/dependency-audit-may-2026.md`, `docs/architecture/reliability-hardening-plan.md`.

**`.planning/`:**
- Purpose: GSD project state and milestone planning.
- Contains: `PROJECT.md`, `REQUIREMENTS.md`, `ROADMAP.md`, `MILESTONES.md`, `STATE.md`, `milestones/`, `codebase/`.
- This mapping output lives in `.planning/codebase/`.

## Key File Locations

**Entry Points:**
- `apps/api/manage.py`: Django management entry point.
- `apps/api/config/asgi.py`: ASGI application with HTTP + WebSocket routing.
- `apps/api/config/celery.py`: Celery app entry point.
- `apps/web/src/main.tsx`: React application entry point.

**Configuration:**
- `.env.example`: Environment variable template.
- `apps/api/pyproject.toml`: Python dependencies, Ruff, pytest-django config.
- `apps/api/config/settings.py`: Django, database, Channels, Celery, provider settings.
- `apps/web/package.json`: frontend dependencies and scripts.
- `apps/web/vite.config.ts`: Vite dev server and proxy.
- `apps/web/tsconfig.json`: strict TypeScript compiler config.
- `infra/docker/compose.local.yml`: local container graph.
- `infra/docker/compose.prod.yml`: production container graph.

**Core Backend Logic:**
- `apps/api/core/models.py`: persistent domain models.
- `apps/api/core/serializers.py`: DRF serializers.
- `apps/api/core/views.py`: viewsets/endpoints.
- `apps/api/core/services.py`: data-first write paths, outbox/event/job request helpers.
- `apps/api/core/tasks.py`: Celery async task implementations.
- `apps/api/core/providers.py`: STT/LLM/search provider abstractions.
- `apps/api/core/provider_health.py`: circuit breaker helpers.
- `apps/api/core/middleware.py`: request logging and idempotency.
- `apps/api/core/consumers.py`: WebSocket consumer.

**Core Frontend Logic:**
- `apps/web/src/api.ts`: typed-ish API client functions and CSRF/idempotency handling.
- `apps/web/src/meetingReducer.ts`: event/snapshot merge logic.
- `apps/web/src/meetingSocket.ts`: WebSocket connection/retry logic.
- `apps/web/src/components/MeetingDashboard.tsx`: central meeting UI orchestration.

**Testing:**
- `apps/api/core/tests/`: pytest backend tests.
- `apps/web/src/phase12-smoke.test.ts`: frontend reducer smoke test.
- `scripts/release-gate-smoke.py`: release gate checks across API/status/auth/dashboard.
- `scripts/check-local.sh`: local check runner.

**Documentation:**
- `README.md`: quick start and stack.
- `AGENTS.md`: agent/project constraints.
- `docs/product/PRD.md`: MVP PRD.
- `docs/architecture/reliability-hardening-plan.md`: reliability plan.
- `docs/operations/`: operational notes.

## Naming Conventions

**Files:**
- Python modules use `snake_case.py`: `provider_health.py`, `middleware.py`, `services.py`.
- Django tests use `test_*.py`: `test_command_workflow.py`.
- React components use `PascalCase.tsx`: `MeetingDashboard.tsx`, `ArtifactPanel.tsx`.
- Frontend utility modules use `camelCase.ts` or lower names: `meetingReducer.ts`, `meetingSocket.ts`, `api.ts`.
- Markdown planning docs use `UPPERCASE.md` for major docs and kebab-like milestone filenames.

**Directories:**
- App directories are short lowercase: `api`, `web`, `core`, `config`, `scripts`, `docs`.
- Django subdirectories follow framework conventions: `migrations`, `management/commands`, `tests`.
- Docker assets live under `infra/docker` rather than app-local folders.

**Special Patterns:**
- `apps/api/core/migrations/000*_*.py`: Django migration order.
- `apps/api/core/tests/test_*.py`: pytest discovery.
- `.planning/milestones/v*/`: archived milestone docs.
- `.pi/gsd/templates/codebase/*.md`: source templates for codebase mapping docs.

## Where to Add New Code

**New backend API resource:**
- Model: `apps/api/core/models.py` plus migration in `apps/api/core/migrations/`.
- Serializer: `apps/api/core/serializers.py`.
- Viewset/action: `apps/api/core/views.py`.
- Route registration: `apps/api/core/urls.py`.
- Service write path: `apps/api/core/services.py` if events/jobs/idempotency matter.
- Tests: `apps/api/core/tests/test_<feature>.py`.

**New async job/provider behavior:**
- Request helper: `apps/api/core/services.py`.
- Task: `apps/api/core/tasks.py`.
- Queue route: `apps/api/config/settings.py` `CELERY_TASK_ROUTES`.
- Provider adapter: `apps/api/core/providers.py` or dedicated module (`llm.py`, `search.py`).
- Tests: provider/job tests in `apps/api/core/tests/`.

**New frontend feature:**
- API function/type shape: `apps/web/src/api.ts`.
- State merge: `apps/web/src/meetingReducer.ts` for snapshot/event-backed data.
- Component: `apps/web/src/components/<FeaturePanel>.tsx`.
- Wiring: `apps/web/src/components/MeetingDashboard.tsx` or `apps/web/src/main.tsx`.
- Smoke test if reducer behavior changes: `apps/web/src/phase12-smoke.test.ts`.

**New deployment/config item:**
- Env placeholder: `.env.example` without real secrets.
- Django setting: `apps/api/config/settings.py`.
- Compose service/resource: `infra/docker/compose.local.yml` and/or `infra/docker/compose.prod.yml`.
- Operational doc: `docs/operations/`.

## Special Directories

**`apps/web/node_modules/`:**
- Purpose: npm dependency install output.
- Source: generated by npm install.
- Committed: should not be committed.

**`apps/web/dist/`:**
- Purpose: Vite build output.
- Source: generated by `npm run build`.
- Committed: should not be committed.

**`apps/api/.venv/`:**
- Purpose: local Python virtual environment.
- Source: generated by Python tooling.
- Committed: should not be committed.

**`.planning/codebase/`:**
- Purpose: generated codebase reference docs.
- Source: `/gsd-map-codebase` workflow.
- Committed: yes, safe if secret scan passes.

---

*Structure analysis: 2026-05-16*
*Update when directory structure changes*
