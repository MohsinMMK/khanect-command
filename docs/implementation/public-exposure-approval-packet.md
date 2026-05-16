# Public Exposure Approval Packet

Status: **not approved**. This packet prepares a future decision only. No public DNS, firewall, reverse proxy, TLS, or Compose public-binding changes have been made.

Public exposure may proceed only after explicit user approval of this packet and its unresolved decisions.

## Current Private Baseline

- VPS: `194.164.149.3` (`srv1222580.hstgr.cloud`), IPv6 `2a02:4780:12:d7c2::1`.
- App path: `/opt/khanect/infra/meeting-ai`.
- Compose file: `infra/docker/compose.prod.yml`.
- API: `127.0.0.1:8000` only.
- Web: `127.0.0.1:5173` only.
- Backup path: `/opt/khanect/backups/meeting-ai`.
- Public DNS/proxy/firewall/TLS: unchanged.

## Required Approval Statement

Approval must be explicit and specific. Example wording:

```text
I approve public exposure for <app-domain> using <proxy> and <tls-method>.
Approved changes: DNS <records>, firewall 80/443, proxy activation, TLS issuance.
Not approved: Compose public app bindings, destructive Docker/DB actions, billing/domain purchases unless separately stated.
Accepted risks: <list accepted risks or none>.
```

Without a statement like this, no public action is authorized.

## Action Authorization Matrix

| Action | Allowed before approval? | Notes |
|---|---:|---|
| Read docs, inspect local config | Yes | Non-mutating only |
| Private localhost health/release gate | Yes, with operator consent if on VPS | No public surface changes |
| DNS record changes | No | Requires explicit approval |
| UFW/firewall changes | No | Requires explicit approval; preserve SSH |
| Reverse proxy install/start/public route | No | Requires explicit approval |
| TLS certificate issuance needing public ports | No | Requires explicit approval |
| Compose public port binding changes | No | Avoid; keep API/web localhost-bound |
| Domain purchase/billing/registrar changes | No | Separate explicit approval required |
| VPS reboot | No | Separate explicit approval required |
| `docker compose down` | No | Separate explicit approval required |
| `docker compose down -v`, `docker volume rm`, `docker system prune` | No | Destructive; separate explicit approval required |
| Production DB restore/drop | No | Separate explicit approval and rollback plan required |

## Decision Table

| Decision | Current value | Required before approval |
|---|---|---|
| Public domain/subdomain | `<app-domain>` | Exact domain |
| DNS provider/access | Unknown | Provider + access method |
| Reverse proxy | Caddy recommended | Caddy/nginx/Traefik decision |
| TLS challenge | Unknown | HTTP-01, TLS-ALPN-01, or DNS-01 |
| IPv4 A record | `194.164.149.3` proposed | Approve/deny |
| IPv6 AAAA record | Defer | Approve only after IPv6 validation |
| `/api/status/` policy | undecided | `public`, `proxy-restricted`, or `auth-required` |
| `/admin/` policy | undecided | Proxy/IP restriction recommended |
| Frontend serving | Vite dev server currently | Static serving or explicit temporary MVP acceptance |
| Rate-limit/auth abuse policy | checklist-only | Proxy/app policy or accepted risk |
| Media/audio backup | DB-only backups today | Plan required before real user uploads |
| Maintenance window | unset | Date/time + rollback contact |

## Required Evidence Before Approval

- [ ] `docker compose -f infra/docker/compose.prod.yml config` passes.
- [ ] `curl -fsS http://127.0.0.1:8000/api/health/` passes on VPS.
- [ ] `/api/status/` reviewed and accepted.
- [ ] `python3 scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml` passes privately.
- [ ] `./scripts/vps-backup.sh --no-prune` succeeds.
- [ ] Restore drill passes.
- [ ] `python manage.py validate_production_env --strict --domain <app-domain>` passes with production `.env`.
- [ ] `docs/implementation/production-security-checklist.md` complete.
- [ ] Logs reviewed for redaction and request IDs.
- [ ] RAM/disk within guardrails.
- [ ] Rollback owner and maintenance window recorded.
- [ ] Open decisions above resolved or risks explicitly accepted.

## Proposed Cutover Summary

Target architecture:

```text
https://<app-domain>/      -> web frontend
https://<app-domain>/api/  -> API on 127.0.0.1:8000
wss://<app-domain>/ws/     -> ASGI WebSocket on 127.0.0.1:8000
```

Rules:

- Expose only proxy on 80/443.
- Keep API/web service ports localhost-only.
- Preserve WebSocket upgrade headers and cookies.
- Start with HSTS disabled; enable later after stable HTTPS.
- Use same-origin routing to preserve session/CSRF behavior.

## Stop Conditions

Stop cutover if any occur:

- SSH access risk or firewall uncertainty.
- DNS propagation points wrong target.
- TLS issuance fails repeatedly.
- Private release gate fails.
- Env validator fails.
- Backup or restore drill fails.
- API/web bind publicly by accident.
- Login, CSRF, workspace switch, meeting create, or WebSocket reconnect fails.
- RAM/disk exceed guardrails.

## Rollback Summary

1. Disable proxy route for `<app-domain>`.
2. Revert/remove DNS records.
3. Close 80/443 only if opened solely for this app and approved.
4. Restore previous `.env` if changed.
5. Verify `curl -fsS http://127.0.0.1:8000/api/health/` on VPS.
6. Confirm API/web remain localhost-only.
7. Keep DB volumes and backups intact.

Forbidden rollback shortcuts without separate approval: `docker compose down -v`, `docker volume rm`, `docker system prune`, reboot, production DB restore/drop.

## Risk Register

| Risk | Status | Mitigation required |
|---|---|---|
| Vite dev server used for prod web | Open | Replace with static serving or accept temporary MVP risk |
| Rate limits not enforced in code | Open | Add proxy/app limits or accept risk |
| `/api/status/` public | Open | Choose public/proxy-restricted/auth-required |
| `/admin/` exposed | Open | Strong credentials + proxy/IP restriction |
| Ollama/SearXNG not deployed | Known | Keep UI/provider status honest |
| Media/audio backup absent | Open | Add plan before real user uploads |
| KVM2 CPU/RAM limits | Known | Keep worker concurrency=1; no large always-on LLM |

## Approval Outcome Log

- Requested by: `<name>`
- Approver: `<name>`
- Timestamp: `<UTC timestamp>`
- Decision: `approved | rejected | needs changes`
- Approved domain: `<app-domain>`
- Approved proxy/TLS method: `<proxy> / <tls-method>`
- Approved public mutations: `<DNS/firewall/proxy/TLS only as listed>`
- Accepted risks: `<none or list>`
- Explicitly not approved: destructive Docker, volume deletion, production restore/drop, billing/domain purchase unless separately stated.
