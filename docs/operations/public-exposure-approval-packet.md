# Public Exposure Approval Packet

Status: **approved and executed for `command.khanect.com`** after explicit user approval.

Public exposure proceeded only for the named domain, proxy, TLS method, and bounded mutations recorded here. Future DNS, firewall, reverse proxy, TLS, VPS service, Compose public-binding, destructive, billing, or rollback mutations still require separate explicit approval.

Related evidence index: `docs/operations/public-exposure-evidence.md`.

## Current Production Beta Baseline

- VPS: `194.164.149.3` (`srv1222580.hstgr.cloud`), IPv6 `2a02:4780:12:d7c2::1`.
- App path: `/opt/khanect/projects/command`.
- Compose file: `infra/docker/compose.prod.yml`.
- Compose project: `khanect-command`.
- API: `127.0.0.1:8000` only.
- Web: `127.0.0.1:5173` only.
- Backup path: `/opt/khanect/backups/meeting-ai`.
- Public DNS/proxy/firewall/TLS: `command.khanect.com` A record points to `194.164.149.3`; Caddy active on 80/443 with automatic HTTPS.
- Provider mode: honest-degraded by default; `faster-whisper` CPU path only, Ollama/SearXNG disabled unless separately approved and validated.
- Public exposure: executed for `command.khanect.com`; further mutations remain approval-gated.

## Explicit Approval Decision Table

| Decision item | Current decision | Approved now? | Evidence/condition before yes |
|---|---|---:|---|
| Public exposure for beta users | Approved for `command.khanect.com` | Yes | User approved proceeding with best options |
| DNS A record to `194.164.149.3` | Hostinger `command` A record, TTL 300 | Yes | Applied and verified |
| DNS AAAA record to `2a02:4780:12:d7c2::1` | Deferred | No | IPv6 proxy/firewall path not enabled |
| Firewall/UFW open `80/tcp` and `443/tcp` | Existing UFW allowance used | Yes | SSH preserved |
| Reverse proxy public route | Caddy route active | Yes | Caddy validates and runs under systemd |
| TLS issuance | Caddy automatic HTTPS | Yes | TLS verifies for `command.khanect.com` |
| Compose public app port bindings | Not approved / not changed | No | API/web remain localhost-only |
| Production `.env` public host/CSRF changes | Updated on VPS without exposing secrets | Yes | Host/CSRF/proxy/secure-cookie settings applied |
| Destructive Docker/DB actions | Not approved | No | Separate explicit approval required |
| Domain purchase/billing/registrar changes | Not approved | No | Separate explicit approval required |

## Required Approval Statement

Approval must be explicit and specific. Example wording:

```text
I approve public exposure for <app-domain> using <proxy> and <tls-method>.
Approved changes: DNS <records>, firewall 80/443, proxy activation, TLS issuance.
Not approved: Compose public app bindings, destructive Docker/DB actions, billing/domain purchases unless separately stated.
Accepted risks: <list accepted risks or none>.
```

Without a statement like this, no public action is authorized.

## Recommended Approval Option

Recommended path that was approved for the first public beta exposure:

| Decision | Recommended value | Reason |
|---|---|---|
| Exposure mode | Single-domain public beta behind reverse proxy | Smallest public surface for MVP |
| Domain | `command.khanect.com` | Matches Khanect Command branding while keeping main/root website unchanged |
| DNS | A record to `194.164.149.3`; defer AAAA initially | IPv4 path is simpler; IPv6 can follow after firewall/proxy validation |
| Reverse proxy | **Caddy** | Simplest config, automatic HTTPS, good WebSocket defaults, best fit for single-VPS MVP |
| TLS method | Caddy automatic HTTPS via HTTP-01 on ports 80/443 | Minimal certbot/renewal operations |
| App binding | Keep API/web on `127.0.0.1` only | Avoid direct app exposure |
| Frontend serving | Prefer Caddy static file serving from built web assets | Avoid exposing Vite dev server publicly |
| `/api/status/` | `proxy-restricted` or `auth-required` | Avoid publishing operational internals by default |
| `/admin/` | Not public, or proxy/IP restricted | Admin path should not be broadly exposed |
| Provider mode | Honest-degraded | Do not claim Ollama/SearXNG live until separately approved and validated |

This recommendation was later approved by the user and executed for `command.khanect.com`. It does not approve future DNS, firewall, proxy, TLS, VPS, destructive, or Compose public-binding changes.

Recommended explicit approval text, to be filled only if user decides to proceed later:

```text
I approve public exposure for command.khanect.com using Caddy automatic HTTPS (HTTP-01).
Approved changes: DNS A record command.khanect.com -> 194.164.149.3, firewall 80/443, Caddy proxy activation, TLS issuance.
Not approved: DNS AAAA record, Compose public app bindings, destructive Docker/DB actions, billing/domain purchases, VPS reboot unless separately stated.
Accepted risks: honest-degraded provider mode; Caddy is a new managed service; HSTS starts disabled.
```

## Current Approval Checklist

- [x] Public subdomain pattern selected: `command.khanect.com`.
- [x] DNS provider/access method confirmed.
- [x] Reverse proxy selected: Caddy.
- [x] TLS challenge method selected: Caddy automatic HTTPS over HTTP-01.
- [x] `/api/status/` exposure policy selected: proxy-restricted/blocked publicly with HTTP 403.
- [x] Frontend serving strategy selected: Caddy static serving from `/opt/khanect/public/command.khanect.com/dist`.
- [x] Rate-limit/auth abuse controls implemented before public beta exposure.
- [x] Media/audio backup policy documented before real user uploads.
- [ ] `/admin/` exposure policy should be reviewed before admin use over public domain.
- [ ] Maintenance window and rollback contact should be recorded before real beta users.

## Required Evidence For Future Exposure Changes

- [ ] `docker compose -f infra/docker/compose.prod.yml config` passes.
- [ ] `curl -fsS http://127.0.0.1:8000/api/health/` passes on approved private host/VPS.
- [ ] Private `/api/status/` readiness reviewed and accepted.
- [ ] `python3 scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml` passes privately.
- [ ] `./scripts/vps-backup.sh --no-prune` succeeds, or a current backup/restore evidence bundle is accepted.
- [ ] Restore drill passes against disposable restore target.
- [ ] Media retention dry-run reviewed; no deletion without backup proof.
- [ ] `python manage.py validate_production_env --strict --domain <app-domain>` passes with production `.env`.
- [ ] `docs/operations/production-security-checklist.md` complete for the change.
- [ ] Logs reviewed for redaction and request IDs.
- [ ] RAM/disk within guardrails.
- [ ] Current evidence reviewed in `docs/operations/public-exposure-evidence.md` and `docs/operations/production-beta-status.md`.
- [ ] Open decisions resolved or risks explicitly accepted.

## Current v1.2 Evidence Snapshot

| Area | v1.2 evidence | Current exposure impact |
|---|---|---|
| Phase 17 frontend tests/build | Frontend dependencies pinned; Vitest/browser-ish coverage added; build checks passed in recorded summaries | Supports UI confidence, not public approval alone |
| Phase 17 backend regression | Backend coverage inventory added; focused acceptance tests passed in API container during production beta acceptance | Rerun before substantial release changes |
| Phase 18 backup/restore | Restore runbook/evidence template added; release gate supports restore proof | Keep release evidence with deployment records |
| Phase 18 media retention | Dry-run-first `media_retention` command and policy exist | Apply/delete requires backup proof and approval |
| Phase 18 outbox/readiness | Durable outbox dispatcher and `/api/status/` readiness signals exist | Required for beta go/no-go evidence |
| Phase 19 provider mode | Honest-degraded mode documented; provider benchmark/failure docs exist | Do not claim unavailable AI/search; providers may be degraded |
| Phase 20 beta UX/docs | Memory search, artifact UX, command degraded messaging, user/support docs exist | Improves beta honesty; future exposure expansion still gated |

## Action Authorization Matrix

| Action | Allowed without new approval? | Notes |
|---|---:|---|
| Read docs, inspect local config | Yes | Non-mutating only |
| Private localhost health/release gate | Yes, with operator consent if on VPS | No public surface changes |
| DNS record changes | No | Requires explicit approval |
| UFW/firewall changes | No | Requires explicit approval; preserve SSH |
| Reverse proxy install/start/public route change | No | Requires explicit approval |
| TLS certificate issuance or route change needing public ports | No | Requires explicit approval |
| Compose public port binding changes | No | Avoid; keep API/web localhost-bound |
| Domain purchase/billing/registrar changes | No | Separate explicit approval required |
| VPS reboot | No | Separate explicit approval required |
| `docker compose down` | No | Separate explicit approval required |
| `docker compose down -v`, `docker volume rm`, `docker system prune` | No | Destructive; separate explicit approval required |
| Production DB restore/drop | No | Separate explicit approval and rollback plan required |

## Current Cutover Summary

Target architecture:

```text
https://command.khanect.com/      -> static web frontend
https://command.khanect.com/api/  -> API on 127.0.0.1:8000
wss://command.khanect.com/ws/     -> ASGI WebSocket on 127.0.0.1:8000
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
- Provider state is claimed as live but status is degraded/unknown without accepted risk.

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
| Vite dev server used for prod web | Closed | Caddy serves static built web assets |
| Rate limits/auth abuse controls | Implemented | App-level DRF/auth throttles exist; proxy-level rate limits still recommended before exposure |
| `/api/status/` public policy | Closed for beta | Caddy blocks `/api/status*` publicly with HTTP 403 |
| `/admin/` exposed | Open | Strong credentials + proxy/IP restriction |
| Ollama/SearXNG not deployed | Known | Keep UI/provider status honest |
| Live restore proof not recorded in repo evidence | Open | Run documented proof on approved private host |
| Media/audio backup before real uploads | Open | Accept/complete backup plan before users |
| KVM2 CPU/RAM limits | Known | Keep worker concurrency=1; no large always-on LLM |

## Approval Outcome Log

- Requested by: user
- Approver: user
- Timestamp: 2026-05-16T19:05:00Z execution update
- Decision: approved and executed for `command.khanect.com`; future mutations require new explicit approval
- Approved domain: `command.khanect.com`
- Approved proxy/TLS method: Caddy / automatic HTTPS over HTTP-01
- Approved public mutations: DNS A record, use existing 80/443 allowance, Caddy route activation, TLS issuance, production host/CSRF/proxy env update
- Accepted risks: honest-degraded provider mode; HSTS initially disabled; no AAAA record
- Explicitly not approved: destructive Docker, volume deletion, production restore/drop, billing/domain purchase unless separately stated.
