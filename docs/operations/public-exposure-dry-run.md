# Public Exposure Dry-Run Checklist

Status: dry-run only. No DNS, proxy, firewall, TLS, or Compose public binding mutation is approved by this document.

## Approval Gate

Runbook stays blocked until `docs/operations/public-exposure-approval-packet.md` is accepted with explicit domain, proxy, TLS method, and approved mutations.

Required approval wording must name:

- `command.<main-domain>`.
- Proxy choice: Caddy, nginx, or Traefik.
- TLS challenge method.
- DNS records approved.
- Firewall ports approved.
- Explicit statement that Compose public app bindings and destructive Docker/DB actions remain not approved unless separately listed.

## Forbidden Before Approval

Do not execute:

- DNS A/AAAA/CNAME mutation.
- Firewall/UFW mutation.
- Reverse proxy install, start, reload, or public route activation.
- TLS certificate issuance requiring public ports.
- Compose port binding changes from `127.0.0.1` to public interfaces.
- Domain purchase, billing, registrar changes.
- `docker compose down`, `docker compose down -v`, `docker volume rm`, `docker system prune`, VPS reboot, production DB restore/drop.

## Dry-Run Commands

Run from repo root or approved private VPS checkout.

```bash
sh -n scripts/public-exposure-preflight.sh
DRY_RUN=1 bash scripts/public-exposure-preflight.sh
```

Expected result while packet is not accepted:

- Script prints `DRY_RUN=1`.
- Required docs are checked.
- Compose config validation is attempted with `docker compose -f infra/docker/compose.prod.yml config`.
- Script prints DNS/proxy/firewall/TLS TODO commands instead of executing them.
- Script exits nonzero with `approval packet not accepted`.

Compose validation only:

```bash
docker compose -f infra/docker/compose.prod.yml config >/tmp/khanect-compose-config.yml
```

Expected output:

- Exit code `0`.
- API port remains `127.0.0.1:8000:8000`.
- Web port remains `127.0.0.1:5173:5173`.

Private smoke evidence, approved private host only:

```bash
curl -fsS http://127.0.0.1:8000/api/health/
curl -fsS http://127.0.0.1:8000/api/status/
python3 scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml
```

Expected output:

- `/api/health/` returns HTTP 200.
- `/api/status/` is `ok` or an explicitly accepted `degraded` state.
- Release gate passes, or failure is recorded as blocker.

Production env validation, after domain decision but before public mutation:

```bash
python manage.py validate_production_env --strict --domain command.<main-domain>
```

Expected output:

- No secret values printed.
- No strict failures.
- Any warning is fixed or listed as accepted risk in approval packet.

## Dry-Run Evidence To Save

Save before approval decision:

- Timestamp and operator.
- Git branch and commit.
- `sh -n scripts/public-exposure-preflight.sh` exit code.
- `DRY_RUN=1 bash scripts/public-exposure-preflight.sh` output and exit code.
- Compose config validation exit code.
- Private health/status output summary.
- Release-gate smoke output summary.
- Backup and restore-drill proof references.
- Current UFW status, DNS records, and proxy state as read-only screenshots or command output.

## Read-Only Inspection Examples

These commands are read-only but still require operator consent on VPS:

```bash
ufw status verbose
ss -tulpn
docker ps
docker compose -f infra/docker/compose.prod.yml ps
dig command.<main-domain> A
dig command.<main-domain> AAAA
```

Do not pair inspection with mutation flags. Do not run DNS provider writes, `ufw allow`, proxy reloads, or certificate issuance before approval.
