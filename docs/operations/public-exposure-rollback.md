# Public Exposure Rollback Plan

Status: rollback rehearsal and operator guide for the live `command.khanect.com` beta. No rollback mutation is authorized unless the user explicitly approves the rollback action.

## Purpose

Rollback restores the private app baseline if approved public exposure fails. Current bounded public baseline:

- API bound to `127.0.0.1:8000` only.
- Web bound to `127.0.0.1:5173` only.
- Public `command.khanect.com` path runs through Caddy on 80/443.
- Caddy serves static frontend and proxies `/api/*` and `/ws/*`.
- Public `/api/status*` is blocked with HTTP 403.
- DB volumes and backups preserved.

## Rollback Order Of Operations

Use only after approved cutover and only for approved resources.

1. Declare incident and freeze further cutover changes.
2. Preserve evidence: timestamps, failing checks, proxy logs, app logs, DNS values, firewall state.
3. Disable or remove proxy route for `<app-domain>`; keep upstream API/web containers private.
4. Revert DNS A/AAAA/CNAME records to previous values, or remove newly added records if no previous record existed.
5. Close `80/tcp` and `443/tcp` only if opened solely for this app and operator confirms SSH remains safe.
6. Restore previous production `.env` host/CSRF/proxy values if they were changed for exposure.
7. Confirm Compose app ports remain localhost-only.
8. Verify private health on VPS: `curl -fsS http://127.0.0.1:8000/api/health/`.
9. Verify `/api/status/` and worker readiness privately.
10. Record final state and follow-up fixes before any new approval request.

## Dry-Run Rehearsal Checklist

Run without changing public infrastructure:

```bash
sh -n scripts/public-exposure-preflight.sh
DRY_RUN=1 bash scripts/public-exposure-preflight.sh
```

Review, do not execute, rollback command shapes:

```bash
# proxy route rollback shape; review only before approval
# caddy reload --config /etc/caddy/Caddyfile
# nginx -t && systemctl reload nginx
# docker compose -f <proxy-compose.yml> config

# DNS rollback shape; provider-specific, review only
# restore previous A record for <app-domain>
# remove new AAAA record if IPv6 path failed

# firewall rollback shape; review only
# ufw status numbered
# ufw delete allow 80/tcp
# ufw delete allow 443/tcp

# TLS rollback shape; review only
# disable failed site config rather than deleting certificate history immediately

# private health verification shape; safe after rollback
curl -fsS http://127.0.0.1:8000/api/health/
```

Expected dry-run result:

- Preflight exits nonzero if approval packet is not accepted.
- DNS/proxy/firewall/TLS commands appear only as TODO/review lines.
- No public route, firewall, DNS, TLS, or Compose binding is changed.

## Component Rollback Notes

### Public Binding / Compose

Preferred rollback is no Compose binding change because public exposure should use proxy only. If a public app binding was approved by exception, revert it to:

```yaml
ports:
  - "127.0.0.1:8000:8000"
  - "127.0.0.1:5173:5173"
```

Then validate before restart:

```bash
docker compose -f infra/docker/compose.prod.yml config
```

### Proxy

Disable only route for `<app-domain>`. Do not stop unrelated proxy services. Preserve WebSocket and access logs for debugging.

### DNS

Use saved pre-cutover values and TTL. Revert A first. Remove AAAA if IPv6 validation failed. Allow propagation time before re-testing.

### TLS

Do not delete certificates during first rollback unless compromised. Disable route or listener config first. Keep renewal logs as evidence.

### Firewall

Never risk SSH. Confirm SSH allow rule before removing 80/443. Close 80/443 only if opened solely for this app and approved for rollback.

## Forbidden Rollback Shortcuts

Do not run without separate explicit approval:

- `docker compose down -v`.
- `docker volume rm`.
- `docker system prune`.
- VPS reboot.
- Production DB restore/drop.
- Backup deletion or prune.
- Domain purchase/billing/registrar mutation.

## Rollback Evidence To Save

- Trigger and timeline.
- Approved cutover packet reference.
- DNS before/after values.
- Firewall before/after status.
- Proxy config diff or route disable evidence.
- TLS error/renewal logs if relevant.
- Private health/status check result.
- Confirmation API/web are localhost-bound.
- Remaining risks and next approval decision.
