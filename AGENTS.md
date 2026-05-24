# AGENTS.md

## Scope
- Repo: `D:/Khanect Command`
- Product: real-time AI meeting assistant + workflow automation SaaS.
- Main docs:
  - `docs/product/PRD.md` — MVP PRD, v0.5.
  - `docs/architecture/dependency-audit-may-2026.md` — CPU-only dependency audit.
  - `docs/architecture/reliability-hardening-plan.md` — reliability plan.
- Core rule: **Data first. Events second. AI third. UI always honest.**

## MVP Constraints
- Target: CPU-only Hostinger VPS, no GPU.
- AI must be local/free-first where practical.
- Transcription: near-realtime 5–10 sec chunks, not sub-second voice-agent streaming.
- Heavy AI work async through Celery.
- Never promise GPU/paid-API latency for CPU MVP.

## Preferred Stack
- Backend: Python 3.12, Django 5.2 LTS, DRF, Channels, Celery.
- Data: PostgreSQL + pgvector, Redis.
- Agents: Agno, tightly pinned.
- STT: `faster-whisper` INT8 CPU, `tiny.en`/`base.en`.
- LLM: Ollama small models only: `qwen3:1.7b`, `qwen2.5:3b`, `llama3.2:3b`.
- Embeddings: FastEmbed + `bge-small-en-v1.5`.
- Search: SearXNG.
- Frontend: React, Vite, TypeScript, shadcn/ui, Base UI wrappers, Mermaid, Recharts.
- shadcn/ui project preset: `b75ctireHA` (`base-luma`, Base UI, neutral theme, Hugeicons, Outfit body font, IBM Plex Sans heading font). Use `bunx --bun shadcn@latest apply b75ctireHA` inside `apps/web` for existing-project preset reapply.

## Reliability Requirements
- Transactional outbox for realtime/WebSocket events.
- Idempotency keys for uploads, commands, audio chunks, transcript chunks, artifact jobs.
- Celery queues: `stt`, `llm`, `research`, `artifacts`, `outbox`, `maintenance`.
- Dead-letter states for failed jobs.
- ProviderHealth + circuit breakers for STT/LLM/search/embedding/artifacts.
- WebSocket reconnect must resync from REST snapshot.
- Store raw `AudioChunk` before STT.
- Backup/restore test required before production users.

## Docker MCP Wrapper
- Wrapper: `C:\Users\Acer\.docker\mcp\mcp-gateway-wrapper.ps1`
- Uses env var: `$env:MCP_PROFILE`
- Known Docker CLI profiles visible: `default`, `lean`.
- Wrapper logical profiles:
  - `lean`: context7, fetch, tavily, prometheus
  - `platform`: kubernetes, terraform, hostinger-mcp-server
  - `observability`: grafana, prometheus
  - `content`: obsidian, tavily, context7, fetch
  - `all`: kubernetes, terraform, hostinger-mcp-server, grafana, prometheus, obsidian, tavily, context7, fetch, temporal, sentry-remote
- Start with profile:
  - `$env:MCP_PROFILE = "lean"; pi`
  - `$env:MCP_PROFILE = "platform"; pi`
- `mcp-add`/`mcp-remove` are session-scoped.

## Pi MCP Usage
- Gateway server: `docker-mcp`
- Commands:
  - `mcp({})`
  - `mcp({ server: "docker-mcp" })`
  - `mcp({ search: "hostinger" })`
  - `mcp({ describe: "tool_name" })`
  - `mcp({ tool: "tool_name", args: "{}", server: "docker-mcp" })`
- Dynamic tools: `docker_mcp_mcp-find`, `docker_mcp_mcp-add`, `docker_mcp_mcp-remove`, `docker_mcp_mcp-config-set`, `docker_mcp_mcp-exec`, `docker_mcp_code-mode`.
- Context7: `docker_mcp_resolve-library-id`, `docker_mcp_get-library-docs`.
- Web/fetch: `docker_mcp_fetch`, `docker_mcp_tavily_search`, `docker_mcp_tavily_research`, `docker_mcp_tavily_extract`, `docker_mcp_tavily_crawl`, `docker_mcp_tavily_map`.

## Hostinger MCP
- Server: `hostinger-mcp-server`.
- Add in current session:
  - `mcp({ tool: "docker_mcp_mcp-add", server: "docker-mcp", args: '{"name":"hostinger-mcp-server","activate":true}' })`
- Call hidden Hostinger tools through exec:
  - `mcp({ tool: "docker_mcp_mcp-exec", server: "docker-mcp", args: '{"name":"VPS_getVirtualMachinesV1","arguments":{}}' })`
- Useful categories: VPS inventory/details/metrics/actions, Docker Compose projects, firewall, public keys, snapshots/backups, DNS, domains, billing, hosting deployments.
- Ask user before destructive/billing tools: delete project, restore backup, recreate/stop VPS, DNS mutation, domain purchase, billing/payment changes.

## Hostinger VPS
- VPS ID: `1222580`
- Hostname: `srv1222580.hstgr.cloud`
- IPv4: `194.164.149.3`
- IPv6: `2a02:4780:12:d7c2::1`
- OS: Ubuntu 24.04.4 LTS
- Kernel: `6.8.0-110-generic`
- Plan: KVM 2
- CPU/RAM/Disk: 2 vCPU / 8GB / 100GB
- State: running
- Docker: `29.1.3`
- Docker Compose: `2.40.3`
- UFW: active; `80/tcp` and `443/tcp` allowed as of May 2026 public exposure cutover.
- Observed usage after May 2026 release gate: 3.0GiB/7.8GiB RAM used (4.7GiB available), 47G/96G disk used (49%, 50G free). Cleaned May 2026: removed multica, hyderabad, monitoring, proxy, omni-api, training, grafana, cadvisor, alertmanager, node-exporter, traefik.

## SSH Access
- Working command:
  - `ssh -i ~/.ssh/codex-hostinger-admin root@194.164.149.3`
- Windows key path: `C:\Users\Acer\.ssh\codex-hostinger-admin`
- Do not commit private keys/secrets.
- Attached public keys observed:
  - `codex-hostinger-admin-home-2026-03-13`
  - `codex-hostinger-admin-2026-03-13`

## VPS Docker State
- Active Khanect Command beta containers:
  - `khanect-command-api-1` — local image `khanect-command-api`, Up, healthy, `127.0.0.1:8000`.
  - `khanect-command-worker-1` — local image `khanect-command-worker`, Up, Celery concurrency 1.
  - `khanect-command-web-1` — local image `khanect-command-web`, Up, `127.0.0.1:5173`.
  - `khanect-command-db-1` — pgvector PostgreSQL 16, Up, healthy, internal only.
  - `khanect-command-redis-1` — Redis 7.4, Up, healthy, internal only.
  - `khanect-command-minio-1` — `minio/minio:RELEASE.2025-09-07T16-13-09Z`, Up, healthy, `127.0.0.1:9000-9001`.
- Other active containers to preserve:
  - `khanect-meeting-ai-db-1`, `khanect-meeting-ai-redis-1` — legacy duplicate Compose project containers observed running; do not remove without explicit cleanup approval.
  - `hermes-agent` — nousresearch/hermes-agent:latest, Up, healthy, `127.0.0.1:8642`.
  - `agno-app` — agno-automation:local, Up, `:8000` internal/no public host port observed.
  - `github-runner-omni-2`, `github-runner-omni`, `github-runner-eventconnect`, `github-runner-web` — CI runners.
- Compose paths:
  - `/opt/khanect/projects/command/infra/docker/compose.prod.yml`
  - `/opt/khanect/infra/agno/docker-compose.yml`
  - `/opt/khanect/infra/ci-runner/docker-compose.yml`
  - `/opt/agents/docker-compose.yml`
- Remaining volumes include `khanect-command_meeting_ai_pgdata`, `khanect-command_meeting_ai_redisdata`, `khanect-command_minio_data`, legacy `khanect-meeting-ai_meeting_ai_pgdata`, legacy `khanect-meeting-ai_meeting_ai_redisdata`, older `khanect-command_command_pgdata`, older `khanect-command_command_redisdata`, plus CI runner cache volumes.
- Remaining images include Khanect Command local images, `minio/minio:RELEASE.2025-09-07T16-13-09Z`, `nousresearch/hermes-agent:latest`, `agno-automation:local`.
- Remaining networks include `khanect-command_default`, `agents_agents-net`, `agno-internal`, `ci-runner-internal`, `edge`.
- Listening ports: 22 (SSH), 80/443 (Caddy), 8000/5173/8642 localhost-only; MinIO 9000/9001 localhost-only.
- Resource budget for MVP stack: keep worker concurrency 1, reserve 1.5GB RAM, use max ~4.5GB RAM for meeting AI, keep disk under 70GB used, avoid always-on large LLM.

## VPS Firecrawl Setup
- Firecrawl is installed as a separate VPS project for Hermes web search/scrape/extract support.
- Project path: `/opt/agents/firecrawl`.
- Compose file: `/opt/agents/firecrawl/docker-compose.yml`.
- Compose project: `firecrawl`.
- Active services:
  - `firecrawl-api` — `ghcr.io/firecrawl/firecrawl:latest`, bound to `127.0.0.1:3002`.
  - `firecrawl-playwright` — `ghcr.io/firecrawl/playwright-service:latest`, internal only.
  - `firecrawl-redis` — `redis:alpine`, internal only.
  - `firecrawl-rabbitmq` — `rabbitmq:3-management`, internal only.
  - `firecrawl-postgres` — `ghcr.io/firecrawl/nuq-postgres:latest`, internal only.
- Data path: `/opt/agents/firecrawl/data`.
- Docker network: `firecrawl_backend`.
- Hermes is attached to `firecrawl_backend` and should use Firecrawl at `http://firecrawl-api:3002`.
- VPS-local Firecrawl URL: `http://127.0.0.1:3002`.
- Firecrawl is not publicly exposed. Access from the PC requires SSH tunneling, for example:
  - `ssh -N -L 3002:127.0.0.1:3002 -i "$HOME\.ssh\codex-hostinger-admin" root@194.164.149.3`
- Do not expose Firecrawl publicly without explicit user approval and protective auth/rate limits; it can fetch arbitrary URLs and consume VPS resources.
- Verified May 2026: Hermes container can call Firecrawl `/v1/scrape` successfully with HTTP 200.

## Public Exposure State
- Approved/executed May 2026 after user approval: `command.khanect.com` public beta endpoint.
- DNS: Hostinger `khanect.com` zone has A record `command -> 194.164.149.3`, TTL 300. AAAA intentionally deferred.
- Proxy: Caddy installed on VPS and active via systemd.
- Caddy config: `/etc/caddy/Caddyfile`.
- Caddy serves static frontend from `/opt/khanect/public/command.khanect.com/dist`.
- Caddy proxies `/api/*` and `/ws/*` to `127.0.0.1:8000`.
- Caddy blocks `/api/status*` publicly with HTTP 403; `/api/health/` is public.
- TLS: Caddy automatic HTTPS issued for `command.khanect.com`; HSTS intentionally disabled initially.
- App env on VPS updated for `DJANGO_ALLOWED_HOSTS=command.khanect.com,localhost,127.0.0.1,api`, CSRF trusted origin `https://command.khanect.com`, secure cookies, proxy SSL header, SSL redirect, Redis channel layer, honest-degraded providers. Do not print or commit `.env` secrets.
- Verification observed after May 2026 release-gate fix: `https://command.khanect.com/` HTTP 200, `/api/health/` HTTP 200, `/api/status/` HTTP 403, TLS verify result 0, remote IP `194.164.149.3`; Caddy static frontend diff from `apps/web/dist/` is 0.
- Full production release gate passed after fix: `python3 scripts/release-gate-smoke.py --compose-project khanect-command --compose-file infra/docker/compose.prod.yml`; all summary checks PASS, including `backup_restore: restored=True catalog=True`.
- Release gate evidence: `DEPLOYMENT_PROVENANCE` recorded `source_commit=archive-sync`, deployed at `2026-05-24T20:25:52+00:00`, notes `patched release-gate, contextchunk migration atomic false, minio pin 2025-09-07`.
- Backups of previous VPS `.env`/Caddyfile stored under `/root/khanect-exposure-backups/`.

## Deployment Safety
- VPS cleaned May 2026 and now hosts meeting AI beta stack.
- Do not run without explicit user approval: `docker compose down`, `docker system prune`, `docker volume rm`, force recreate, firewall changes, reboot, DNS mutation, Caddy route removal, TLS/cert destructive changes.
- App path: `/opt/khanect/projects/command`.
- VPS app directory is archive/sync style, not guaranteed git checkout; record `DEPLOYMENT_PROVENANCE` on each deploy.
- Compose project: `khanect-command`. Always pass `-p khanect-command` for production commands because compose file `name:` may otherwise target stale `khanect-meeting-ai` containers.
- Release-gate command: `python3 scripts/release-gate-smoke.py --compose-project khanect-command --compose-file infra/docker/compose.prod.yml`.
- Keep API/web/MinIO Compose ports localhost-only; expose only frontend/API/WebSocket through Caddy on 80/443.

## Safe Read-Only SSH Commands
- `ssh -i ~/.ssh/codex-hostinger-admin root@194.164.149.3 'hostname && uptime && docker ps'`
- `ssh -i ~/.ssh/codex-hostinger-admin root@194.164.149.3 'docker compose ls'`
- `ssh -i ~/.ssh/codex-hostinger-admin root@194.164.149.3 'find /opt -maxdepth 4 -name docker-compose.yml -o -name compose.yml'`

## Local Notes
- `D:/vps` checked: only `nul` 0B found; no useful project files.

## Pi Extensions
- Loaded packages as of May 18 2026: `pi-subagents`, `context-mode`, `pi-web-access`, `taskplane`, `pi-smart-fetch`, `pi-simplify`, `pi-caveman`, `@juicesharp/rpiv-ask-user-question`, `@juicesharp/rpiv-todo`, `pi-agent-browser-native`, `pi-mcp-adapter`, `pi-btw`.
- Removed packages: `pi-gsd` was wiped globally and from project `.pi/gsd`; do not expect `/gsd-*` prompts after restart unless reinstalled.
- Web/research: use `pi-web-access` for general web search and repo/docs discovery; use `pi-smart-fetch` when a URL is known and clean readable extraction is needed; use `pi-agent-browser-native` for JS-heavy pages, auth/profile pages, screenshots, clicking, forms, and visual QA.
- Planning/execution: use `taskplane` for orchestrated task packets/batches; use `pi-subagents` for delegated research/review/planning when active.
- `pi-subagents` artifact policy: always pass explicit `output` paths for artifact-producing runs; for `/run`, relative `output` resolves against repo `cwd`, so never rely on default root filenames.
- `pi-subagents` chain policy: set `chainDir` for persistent chain artifacts; still set per-step `output` paths intentionally.
- Never leave generated `context.md`, `plan.md`, `progress.md`, or `research.md` in repo root.
- Use `.agent-runs/<run-id>/...` for ephemeral artifacts; persist long-lived artifacts intentionally under `docs/history/subagents/...` or `.planning/...` only.
- Clarification/UI: use `ask_user_question` from `@juicesharp/rpiv-ask-user-question` for structured user choices.
- Workflow helpers: use `context-mode` for large output/log/test analysis; use `todo` from `@juicesharp/rpiv-todo` for multi-step local task tracking; use `mcp` from `pi-mcp-adapter` for Docker/Hostinger gateway; `pi-caveman` enforces terse style; `pi-simplify` and `pi-btw` provide extra workflow helpers.
- Current policy: no pi packages should be filtered; `pi list` must show no `(filtered)` entries.

## Agent Rules
- Read existing docs before architecture changes.
- Use Context7 before adding framework-specific code.
- Use Hostinger MCP for VPS metadata/Docker Compose project operations.
- Use SSH only for safe explicit commands unless user approves mutations.
- Never expose secrets in files or final answers.
- Write artifacts to files; summarize paths only.
- Build reliability primitives early: outbox, idempotency, jobs, provider health.
