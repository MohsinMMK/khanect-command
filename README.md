# Khanect Command Meeting AI

CPU-aware MVP foundation for a meeting assistant and workflow automation SaaS.

## Stack

- Backend: Python 3.12, Django 5.2 LTS, DRF, Channels, Celery
- Data: PostgreSQL 16 + pgvector, Redis
- Frontend: Vite, React, TypeScript
- AI target: faster-whisper INT8 CPU, Ollama small models, FastEmbed, SearXNG
- Deployment target: Hostinger VPS beta stack under `/opt/khanect/projects/command`
- Public beta URL: <https://command.khanect.com/>

## Local Quick Start

```bash
docker compose -f infra/docker/compose.local.yml up --build
```

Open:

- Web: <http://localhost:5173>
- API health: <http://localhost:8000/api/health/>

Validate Compose config:

```bash
docker compose -f infra/docker/compose.local.yml config
```

## Resource Budget

Hostinger VPS baseline:

- 2 vCPU
- 7.9GB RAM
- 96GB disk
- 4GB swap
- no GPU

Local MVP service limits encoded in Compose:

| Service | CPU limit | Memory limit |
|---|---:|---:|
| PostgreSQL + pgvector | 0.75 | 768MB |
| Redis | 0.25 | 384MB |
| Django API | 0.75 | 1024MB |
| Celery worker | 0.50 | 1024MB |
| Vite web | 0.50 | 768MB |

Total nominal cap: ~3.9GB. Future STT/LLM workers must run with concurrency=1.

## Planning Docs

- PRD: `docs/product/PRD.md`
- Dependency audit: `docs/architecture/dependency-audit-may-2026.md`
- Reliability plan: `docs/architecture/reliability-hardening-plan.md`
- GSD project: `.planning/PROJECT.md`
- GSD roadmap: `.planning/ROADMAP.md`

## Production Beta

- Active public endpoint: <https://command.khanect.com/>
- Public health: <https://command.khanect.com/api/health/>
- Public `/api/status/` remains blocked by Caddy with HTTP 403; use private/VPS checks for readiness details.
- Caddy serves the static frontend from `/opt/khanect/public/command.khanect.com/dist` and proxies `/api/*` and `/ws/*` to `127.0.0.1:8000`.
- Compose project: `khanect-command`; API/web ports remain localhost-only.

## Safety Rules

- Do not disturb existing VPS services: `hermes-agent`, `agno-app`, GitHub runners.
- Ask before destructive VPS, DNS, billing, firewall, public proxy, Caddy route, TLS, volume, backup restore, or provider runtime changes.
