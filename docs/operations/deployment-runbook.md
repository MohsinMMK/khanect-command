# Deployment Runbook

Target: Hostinger VPS `194.164.149.3`, Ubuntu 24.04, Docker installed.

## Current Status

Public beta deployment completed and accepted for `command.khanect.com`.

- Path: `/opt/khanect/projects/command`
- Compose file: `infra/docker/compose.prod.yml`
- Compose project: `khanect-command`
- API: `127.0.0.1:8000` only
- Web: `127.0.0.1:5173` only
- Public DNS/proxy/firewall/TLS: `command.khanect.com` A record points to `194.164.149.3`; Caddy serves static frontend and proxies `/api/*` and `/ws/*`.
- Public status policy: `/api/status*` returns HTTP 403; `/api/health/` remains public.
- Health: API `ok`
- Smoke test: release gate passed; public browser QA verified login, meeting, transcript, Agent War Room workflow, approval rejection, refresh persistence, and mobile viewport.

## Safety

Do not run public proxy, DNS, firewall, Caddy route, TLS, provider runtime, backup restore, or destructive cleanup mutations without explicit approval.
Deploy app under:

```bash
/opt/khanect/projects/command
```

Keep existing services untouched:

- `hermes-agent`
- `agno-app`
- GitHub runners

## Production Beta Deploy

```bash
ssh -i ~/.ssh/codex-hostinger-admin root@194.164.149.3
cd /opt/khanect/projects/command
# clone/pull private repo with approved credential path
cp .env.example .env
# edit secrets before start
docker compose -f infra/docker/compose.prod.yml up -d --build
docker compose -f infra/docker/compose.prod.yml ps
curl -fsS http://127.0.0.1:8000/api/health/
```

## Public Exposure Readiness

Reverse proxy/domain/TLS plan lives in `docs/operations/public-exposure-plan.md`.

Approval packet lives in `docs/operations/public-exposure-approval-packet.md`.

The initial `command.khanect.com` exposure is approved and executed. No further public DNS, proxy, firewall, TLS, Caddy route, provider runtime, or Compose binding changes are allowed without explicit approval recorded in a new packet/update. API/web remain private on `127.0.0.1:8000` and `127.0.0.1:5173`.

## Backups

Database backup script and timer docs live in `docs/operations/vps-backups.md`.

Manual VPS backup:

```bash
cd /opt/khanect/projects/command
./scripts/vps-backup.sh
```

Default backup path: `/opt/khanect/backups/meeting-ai`. Phase 15 15-03 covers DB backups only; production restore remains approval-gated and restore drill uses a temporary database.

## Resource Guardrails

- Keep stack around 4GB RAM cap.
- Keep STT/LLM workers concurrency=1.
- Do not expose ports publicly before health/log review.
- Check disk before model downloads.

## Rollback

`docker compose down` requires explicit approval before execution.

```bash
cd /opt/khanect/projects/command
docker compose -f infra/docker/compose.prod.yml down
```

Volumes are preserved unless `-v` is explicitly used. Do not use `-v` without approval.
