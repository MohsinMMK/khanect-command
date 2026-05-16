# Phase 21: Public Exposure Approval Path - Context

**Gathered:** 2026-05-16  
**Status:** Ready for planning  
**Source:** Roadmap + exposure docs + security settings

<domain>
## Phase Boundary

Phase 21 prepares a public beta exposure approval path. It updates approval evidence, adds abuse controls required before exposure, dry-runs checklists/rollback where safe, and records that actual public exposure remains blocked unless explicit approval is granted.

**Hard boundary:** Do not mutate DNS, proxy, firewall, TLS, public Compose bindings, domain settings, or VPS services without explicit user approval of the approval packet.

## Requirements

- **PUB12-01**: Public exposure approval packet is reviewed and updated with current deployment evidence.
- **PUB12-02**: Proxy/TLS/DNS/firewall execution checklist is staged but not executed without explicit approval.
- **PUB12-03**: Rate-limit/auth abuse controls are implemented before any public beta exposure.
- **PUB12-04**: Rollback plan is rehearsed or dry-run validated before public exposure.

## Success Criteria

1. Approval packet is current with v1.2 evidence.
2. Rate-limit/auth abuse controls exist before exposure.
3. Proxy/TLS/DNS/firewall checklist and rollback are dry-run validated.
4. No public mutation happens unless user explicitly approves the packet.
</domain>

<decisions>
## Existing Public Exposure Work

- `docs/operations/public-exposure-plan.md` exists from Phase 16.
- `docs/operations/production-security-checklist.md` exists.
- `validate_production_env` management command exists.
- `.env.example` has production security placeholders and public surface policy placeholders.
- v1.2 now adds Phase 17-20 evidence: tests, release gates, backups/restore docs, media retention, outbox dispatcher, provider honest-degraded mode, beta UX, user/operator docs.

## Execution Model

- Plans 21-01, 21-02, 21-03 are executable safely without public mutation.
- Plan 21-04 must produce an approval-required no-op/packet unless user explicitly approves public exposure execution. Default outcome should mark public mutation `not executed` and keep requirement satisfied by approval gate enforcement.
</decisions>

<references>
## Canonical References

- `.planning/ROADMAP.md`
- `.planning/REQUIREMENTS.md`
- `.planning/STATE.md`
- `.planning/PROJECT.md`
- `docs/operations/public-exposure-plan.md`
- `docs/operations/production-security-checklist.md`
- `docs/operations/beta-operations-readiness.md`
- `docs/operations/demo-readiness.md`

## Key Source Files

- `apps/api/config/settings.py`
- `apps/api/core/views.py`
- `apps/api/core/management/commands/validate_production_env.py`
- `apps/api/core/tests/test_production_env_validation.py`
- `infra/docker/compose.prod.yml`
- `.env.example`
- `scripts/release-gate-smoke.py`
</references>
