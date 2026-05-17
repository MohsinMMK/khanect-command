# Public Exposure Plan

Status: original plan plus current baseline. Public beta exposure for `command.khanect.com` has been approved and executed; future DNS, firewall, reverse proxy, TLS, Caddy route, provider runtime, or Compose public-binding changes still need explicit approval.

## Current Production Beta Baseline

- VPS: Hostinger Ubuntu 24.04, IPv4 `194.164.149.3`, IPv6 `2a02:4780:12:d7c2::1`.
- App path: `/opt/khanect/projects/command`.
- Compose file: `infra/docker/compose.prod.yml`.
- Compose project: `khanect-command`.
- API: `127.0.0.1:8000` only.
- Web: `127.0.0.1:5173` only.
- Public DNS/proxy/firewall/TLS: `command.khanect.com` A record to `194.164.149.3`; Caddy active on 80/443 with automatic HTTPS.
- Public `/api/status*`: blocked with HTTP 403.
- Backup dir: `/opt/khanect/backups/meeting-ai`.
- Release gate: `python3 scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml`.

## Approval Gates

Explicit approval is required before any of these actions:

- DNS A/AAAA/CNAME changes.
- Firewall/UFW changes.
- Reverse proxy install, start, route activation, or public bind.
- Public certificate issuance if it requires opening ports.
- Compose port binding changes.
- Production restore, DB drop, volume deletion, Docker prune, reboot.
- Domain purchase, billing, or registrar changes.

Phase 16 16-01 is docs-only. Public launch remains opt-in. Final approval packet: `docs/operations/public-exposure-approval-packet.md`.

## Proposed Public Architecture

Recommended shape:

```text
Internet
  -> https://<app-domain>
  -> reverse proxy on VPS :443/:80
  -> /        -> web frontend
  -> /api/*   -> API at 127.0.0.1:8000
  -> /ws/*    -> ASGI WebSocket at 127.0.0.1:8000
```

Keep API/web containers private. Do not publish app service ports directly to the internet.

Same-origin routing is preferred because current frontend uses session cookies, CSRF token headers, `/api`, and `/ws` paths.

## Reverse Proxy Options

| Option | Pros | Cons | Fit |
|---|---|---|---|
| Caddy | Simple config, automatic HTTPS/renewal, good WebSocket defaults | New service to install/manage | Recommended for single-VPS MVP after approval |
| nginx + certbot | Common, explicit control | More manual cert renewal/config | Acceptable if operator prefers nginx |
| Traefik | Good for many Docker apps | More moving parts; prior Traefik was removed | Defer unless multi-app routing needed |

Proposed first implementation after approval: Caddy or nginx as separate proxy service, with API/web still localhost-bound.

## Domain and DNS Plan

Decisions needed before execution:

- Public domain/subdomain, e.g. `<app-domain>`.
- DNS provider and credentials/access method.
- ACME email address.
- Route shape: same-origin `https://<app-domain>/api` and `wss://<app-domain>/ws` recommended.
- Maintenance window and rollback contact.
- Whether to publish IPv6 AAAA record. Only add AAAA after IPv6 firewall/proxy validation.

Planned DNS steps after approval:

1. Record current DNS values and TTL.
2. Lower TTL ahead of cutover if possible.
3. Add/replace A record to `194.164.149.3`.
4. Optionally add AAAA to `2a02:4780:12:d7c2::1` after IPv6 validation.
5. Verify propagation with `dig`/DNS provider UI.
6. Do not remove old records until HTTPS smoke passes.

## TLS Plan

Preferred: Let's Encrypt ACME via chosen proxy.

- HTTP-01 requires port 80 reachable during issuance.
- TLS-ALPN-01 requires 443 reachable.
- DNS-01 is safer when ports cannot be opened yet, but needs DNS API/token handling.
- Redirect HTTP to HTTPS only after certificate issuance works.
- Enable HSTS only after repeated HTTPS validation; avoid early lock-in.
- Verify renewal status/dry-run before production users.

## Django and App Settings Prerequisites

Before public exposure, ensure production `.env` and settings cover:

- `DJANGO_DEBUG=0`.
- Strong `DJANGO_SECRET_KEY` stored only on VPS, never committed.
- `DJANGO_ALLOWED_HOSTS=<app-domain>` plus any required internal hostnames.
- `DJANGO_CSRF_TRUSTED_ORIGINS=https://<app-domain>`.
- Secure cookies: `SESSION_COOKIE_SECURE=True`, `CSRF_COOKIE_SECURE=True` once settings support exists.
- Proxy SSL headers and scheme handling configured safely.
- `CHANNEL_LAYER_BACKEND=redis` for public WebSocket reliability.
- Rate limits and auth abuse controls from Phase 16 16-02.
- Decide whether public `/api/status/` remains unauthenticated, IP-limited, or reduced.

Current prod web container runs Vite dev server on port 5173. Public exposure should either replace this with a static build served by proxy/static server or explicitly approve temporary MVP use.

## Firewall Plan

Before any firewall mutation:

1. Record current UFW rules.
2. Confirm SSH remains allowed.
3. Open only `80/tcp` and `443/tcp` if approved.
4. Keep `8000` and `5173` localhost-only.
5. Verify remote SSH after each firewall change.

## Pre-Cutover Checklist

- Private release gate passes.
- `/api/health/` returns 200 locally.
- `/api/status/` is `ok` or accepted `degraded`, with DB/Redis/worker OK.
- Backup script runs and restore drill passes.
- Disk below guardrail; backup path verified.
- Secrets reviewed; no real secrets committed.
- Production security checklist complete: `docs/operations/production-security-checklist.md`.
- Env validator passes: `python manage.py validate_production_env --strict --domain <app-domain>`.
- Approval packet accepted: `docs/operations/public-exposure-approval-packet.md`.

## Cutover Runbook Draft

Do not execute without approval.

1. Run DB backup: `./scripts/vps-backup.sh --no-prune`.
2. Run full release gate privately.
3. Install/start proxy config in disabled or local-test mode where possible.
4. Validate proxy upstreams from VPS locally.
5. Apply DNS change.
6. Open firewall ports 80/443 if approved and needed.
7. Issue TLS certificate.
8. Verify:
   - `curl -I https://<app-domain>/`
   - `curl -fsS https://<app-domain>/api/health/`
   - login/logout
   - workspace switch
   - meeting create/end
   - transcript submit
   - WebSocket reconnect over `wss://<app-domain>/ws/...`
9. Review proxy and app structured logs.

## Rollback Plan

If cutover fails:

1. Disable/remove proxy route for `<app-domain>`.
2. Revert DNS to previous records or remove new records.
3. Close 80/443 only if opened solely for this app and approved by operator.
4. Restore previous `.env` values if changed.
5. Confirm API/web remain private on `127.0.0.1:8000` and `127.0.0.1:5173`.
6. Verify local health: `curl -fsS http://127.0.0.1:8000/api/health/`.
7. Keep DB volumes and backups intact.

Forbidden rollback shortcuts without separate approval: `docker compose down -v`, `docker volume rm`, `docker system prune`, VPS reboot, production DB restore/drop.

## Open Decisions

- Final domain/subdomain.
- Reverse proxy choice: Caddy, nginx, or Traefik.
- TLS challenge method.
- Whether `/api/status/` remains public.
- Static frontend serving strategy.
- Media/audio backup plan before real user uploads.
