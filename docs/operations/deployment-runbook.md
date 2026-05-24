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
- Smoke test: run `scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml`; save JSON output and summary before accepting release.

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

The VPS app path is a copied working tree, not necessarily a git checkout. Treat deploy as archive/sync unless a git checkout is explicitly created later.

```bash
ssh -i ~/.ssh/codex-hostinger-admin root@194.164.149.3
cd /opt/khanect/projects/command
cp .env.example .env
# edit secrets before start
printf '%s\n' "source_commit=$(git rev-parse HEAD 2>/dev/null || echo archive-sync)" "deployed_at=$(date -Is)" > /opt/khanect/projects/command/DEPLOYMENT_PROVENANCE
# Pull pinned runtime images, including MinIO release tag from compose.prod.yml.
docker compose -p khanect-command -f infra/docker/compose.prod.yml pull minio
docker compose -p khanect-command -f infra/docker/compose.prod.yml up -d --build
docker compose -p khanect-command -f infra/docker/compose.prod.yml ps
curl -fsS http://127.0.0.1:8000/api/health/
```

Frontend has two deployment paths:

1. Compose `web` container listens on `127.0.0.1:5173` for private smoke checks.
2. Public Caddy serves static files from `/opt/khanect/public/command.khanect.com/dist`.

After building `apps/web/dist/`, sync it to the Caddy static path and reload Caddy only after config review:

```bash
mkdir -p /opt/khanect/public/command.khanect.com/dist
rsync -a --delete apps/web/dist/ /opt/khanect/public/command.khanect.com/dist/
caddy validate --config /etc/caddy/Caddyfile
systemctl reload caddy
```

Private API checks must be proxy-aware when Django secure proxy settings are enabled. Prefer public HTTPS for public contract checks, Django test client with `secure=True` for in-container smoke checks, or explicit proxy headers for localhost checks:

```bash
curl -fsS -H 'Host: command.khanect.com' -H 'X-Forwarded-Proto: https' http://127.0.0.1:8000/api/health/
```

MinIO runtime must match the pinned image in `infra/docker/compose.prod.yml` (`minio/minio:RELEASE.2025-09-07T16-13-09Z`). Do not use `minio/minio:latest` in production evidence.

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
