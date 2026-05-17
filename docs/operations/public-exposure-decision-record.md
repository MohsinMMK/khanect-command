# Public Exposure Decision Record

Status: **EXECUTED after explicit user approval**.

Original record: 2026-05-16T18:30:16Z  
Execution update: 2026-05-16T19:05:00Z  
Phase/plan: `21-public-exposure-approval-path` / `21-04` plus user-approved execution follow-up  
Requirement: `PUB12-04`

## Decision

Public exposure was originally **NOT EXECUTED** because no explicit approval statement was present for domain, proxy, TLS method, DNS records, firewall ports, or public mutations.

The user later approved proceeding with best options for `command.khanect.com`. Approved execution path:

- Domain: `command.khanect.com`.
- DNS: Hostinger A record `command -> 194.164.149.3`, TTL 300.
- Proxy: Caddy.
- TLS: Caddy automatic HTTPS.
- Firewall: existing UFW 80/443 allowance used; no SSH rule removal.
- App ports: kept localhost-only; no Compose public app binding.
- Exclusions: no destructive Docker/volume/database action, billing/domain purchase, VPS reboot, or AAAA record.

## Execution Result

Public exposure was executed with the approved bounded changes:

- DNS A record added/updated in Hostinger DNS for `command.khanect.com`.
- Caddy installed and activated on the VPS.
- TLS certificate issued automatically by Caddy.
- Static frontend built and served from `/opt/khanect/public/command.khanect.com/dist`.
- `/api/*` and `/ws/*` proxy to `127.0.0.1:8000`.
- `/api/status*` blocked publicly with HTTP 403; `/api/health/` remains public.
- Production `.env` host/CSRF/proxy/secure-cookie settings updated on VPS without exposing secrets.
- No Compose public app binding changes were made.
- No destructive Docker, volume, database, billing, domain purchase, or VPS reboot action was executed.

Verification observed:

- `https://command.khanect.com/` -> HTTP 200.
- `https://command.khanect.com/api/health/` -> HTTP 200.
- `https://command.khanect.com/api/status/` -> HTTP 403.
- TLS verification result: `0`.
- Remote IP: `194.164.149.3`.

## Remaining Approval Steps

The initial `command.khanect.com` public beta exposure has already been approved and executed. Before any further exposure expansion or mutation, the user must provide explicit approval after reviewing `docs/operations/public-exposure-approval-packet.md`.

Required approval must name:

- App domain/subdomain.
- Proxy choice: Caddy, nginx, or Traefik.
- TLS challenge method.
- DNS records approved.
- Firewall ports approved.
- Exact public mutations approved.
- Explicit exclusions for Compose public app bindings, destructive Docker/DB actions, and billing/domain purchases unless separately approved.
- Accepted risks, or `none`.

## Safe Next Commands

Dry-run and read-only checks only:

```bash
sh -n scripts/public-exposure-preflight.sh
DRY_RUN=1 bash scripts/public-exposure-preflight.sh
docker compose -f infra/docker/compose.prod.yml config
```

Private host checks on approved private host/VPS:

```bash
curl -fsS http://127.0.0.1:8000/api/health/
curl -fsS http://127.0.0.1:8000/api/status/
python3 scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml
```

Further mutations still require explicit approval: DNS changes beyond current A record, AAAA enablement, firewall changes, Caddy route removal, destructive Docker/DB actions, billing/domain purchases, VPS reboot, or production restore/drop.
