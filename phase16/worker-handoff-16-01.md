# Phase 16 16-01 Worker Handoff

## Implemented

- Added `docs/implementation/public-exposure-plan.md`.
  - Current private baseline: VPS path, compose file, localhost-only API/web bindings, backup/release gate paths.
  - Explicit approval gates for DNS, firewall, proxy, TLS, Compose binding, destructive Docker, restore, billing/domain actions.
  - Proposed same-origin HTTPS architecture:
    - `/` -> web frontend
    - `/api/*` -> API on `127.0.0.1:8000`
    - `/ws/*` -> ASGI WebSocket on `127.0.0.1:8000`
  - Reverse proxy options: Caddy, nginx+certbot, Traefik.
  - DNS/TLS plan and cutover checklist.
  - Django/app prerequisites for Phase 16 follow-up.
  - Firewall plan and rollback plan.
  - Open decisions: domain, proxy, TLS challenge, status exposure policy, frontend serving, media backup.
- Updated `docs/implementation/deployment-runbook.md`.
  - Linked public exposure plan.
  - Re-stated no public DNS/proxy/firewall/Compose binding changes without explicit approval.
  - Added explicit approval gate before `docker compose down` rollback command.
- Updated `docs/implementation/release-gate.md`.
  - Linked public exposure plan.
  - Expanded public exposure gate to require security checklist, backup/restore, rollback review, and explicit approval.
- Updated planning:
  - `.planning/ROADMAP.md`: `16-01` complete, Phase 16 `1/3 In progress`.
  - `.planning/REQUIREMENTS.md`: `PUB-01` complete; `PUB-02`/`PUB-03` pending.
  - `.planning/STATE.md`: Phase 16 plan 1/3, progress 93%, next `16-02`.

## Validation

Local/docs-only:
- `git diff --check` -> OK
- `grep -n "127.0.0.1:8000\|127.0.0.1:5173" infra/docker/compose.prod.yml`
  - API remains `127.0.0.1:8000:8000`
  - Web remains `127.0.0.1:5173:5173`
- `python scripts/release-gate-smoke.py --help` -> OK
- `bash -n scripts/vps-backup.sh` -> OK

No VPS mutations. No DNS/firewall/proxy/TLS/Compose binding changes.

## Subagents

- Planner and context-builder used for 16-01 scope/context.
- Reviewer found one blocker: deployment runbook rollback used `docker compose down` without explicit approval gate.
- Blocker fixed.
- Final reviewer returned no blockers.

## Recommended Next Step

Proceed to Phase 16 `16-02`: production security checklist and env validation.
