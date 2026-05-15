# Phase 1 Plan: Monorepo and Local Infrastructure

**Date:** 2026-05-16  
**Roadmap phase:** 1 of 10  
**Goal:** Developer can run full local skeleton.

## Scope

- Create monorepo structure.
- Add backend Python dependency baseline.
- Add frontend Vite/React baseline.
- Add Docker Compose with PostgreSQL+pgvector, Redis, API, worker, and web services.
- Encode VPS-aware resource limits.
- Add health checks and local runbook.

## Execution Plans

### 01-01: Monorepo structure

Create:

- `apps/api`
- `apps/web`
- `infra/docker`
- `docs/implementation`
- `scripts`

### 01-02: Backend baseline

Add:

- Python 3.12 Docker image.
- Django/DRF/Channels/Celery/pgvector dependencies.
- Minimal config package.
- Health endpoint placeholder.
- Celery app placeholder.

### 01-03: Frontend baseline

Add:

- Vite + React + TypeScript package files.
- Minimal app shell.
- Health probe page content.

### 01-04: Docker Compose foundation

Add services:

- `db`: pgvector PostgreSQL.
- `redis`: Redis queue/cache.
- `api`: Django ASGI server placeholder.
- `worker`: Celery worker placeholder.
- `web`: Vite dev server.

Resource profile:

- Total local stack target below ~3GB RAM.
- CPU-heavy future workers limited to concurrency=1.
- Reserve VPS headroom for OS, swap, runners, hermes-agent, agno-app.

### 01-05: Health checks and runbook

Add:

- `.env.example`
- `README.md`
- service health checks
- basic verification commands

## Done Criteria

- `docker compose -f infra/docker/compose.local.yml config` passes.
- `README.md` documents local start and resource budget.
- GSD state/roadmap updated for Phase 1 completion.
