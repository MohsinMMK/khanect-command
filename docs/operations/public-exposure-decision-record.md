# Public Exposure Decision Record

Status: **NOT EXECUTED**.

Recorded: 2026-05-16T18:30:16Z  
Phase/plan: `21-public-exposure-approval-path` / `21-04`  
Requirement: `PUB12-04`

## Decision

Public exposure was **NOT EXECUTED** because no explicit approval statement was present for domain, proxy, TLS method, DNS records, firewall ports, or public mutations.

Ambiguous or implicit approval is not authorization. Existing approval packet remains `not approved`.

## Execution Result

No public mutation was executed:

- No DNS record changes.
- No firewall/UFW changes.
- No reverse proxy install, reload, route activation, or public listener change.
- No TLS certificate issuance.
- No Compose public binding changes.
- No production `.env` public host/CSRF changes.
- No destructive Docker, volume, database, billing, domain, or VPS actions.

Requirement `PUB12-04` is satisfied by enforced approval gate, dry-run readiness, rollback rehearsal docs, and this decision record. It is not satisfied by unapproved mutation.

## Remaining Approval Steps

Before any public exposure execution, user must provide explicit approval after reviewing `docs/operations/public-exposure-approval-packet.md`.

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

Private host checks only after operator consent on approved private host/VPS:

```bash
curl -fsS http://127.0.0.1:8000/api/health/
curl -fsS http://127.0.0.1:8000/api/status/
python3 scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml
```

Do not run DNS/proxy/firewall/TLS/public Compose binding mutations until explicit approval exists.
