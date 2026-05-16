# Phase 18: Production Operations Readiness - Context

**Gathered:** 2026-05-16  
**Status:** Ready for planning  
**Source:** Roadmap + codebase map + Phase 17 outputs

<domain>
## Phase Boundary

Phase 18 proves operators can recover, retain, and monitor beta data before real users. It focuses on backup/restore evidence, media/audio retention, durable outbox dispatch decision/implementation, and stronger status readiness.

This phase must not expose the app publicly. No DNS, proxy, firewall, TLS, or Compose public binding changes.

## Requirements

- **OPS12-01**: Backup/restore runbook is verified end-to-end against a disposable restore target and recorded as evidence.
- **OPS12-02**: Media/audio retention and backup policy exists before real user uploads.
- **OPS12-03**: Durable multi-process outbox dispatcher is implemented or explicitly deferred with documented risk.
- **OPS12-04**: Status/readiness checks include enough signals for operator go/no-go before beta.

## Phase Success Criteria

1. Backup/restore evidence exists for a disposable restore target.
2. Media/audio retention and backup policy is documented and, where practical, automated.
3. Durable outbox dispatcher decision is implemented or explicitly deferred with risk acceptance.
4. Status/readiness checks include beta go/no-go signals for DB, Redis, worker, providers, jobs, outbox, backups, and media.
</domain>

<decisions>
## Implementation Decisions

### Backup/restore proof
- Use existing `scripts/vps-backup.sh` and `scripts/release-gate-smoke.py` restore drill path where possible.
- Record evidence in docs; do not run destructive restore against production DB.
- If live VPS run is not approved/available, create runbook + evidence template and mark live proof pending.

### Media/audio retention
- Policy must cover uploaded audio chunk files under Django media storage, transcript metadata, context uploads, generated artifacts, and backup inclusion/exclusion.
- Prefer management command or script that can dry-run before deletion.
- Avoid deleting any data during planning/execution unless explicit retention cleanup command is intentionally run in dry-run mode.

### Outbox dispatcher
- Current `publish_event_after_commit` is best-effort in-process Channels publish; durable `OutboxEvent` rows exist.
- Phase 18 should either implement a Celery/management dispatcher for unpublished/failed outbox rows or formally document deferral risk.
- Preferred implementation: small idempotent dispatch function + Celery task on `outbox` queue + tests + status counts.

### Readiness/status
- Extend `/api/status/` through `apps/api/core/status.py` rather than adding new endpoint unless necessary.
- Include beta signals: outbox backlog/oldest age/errors, backup evidence freshness if represented in file/doc/status, media usage/retention config, worker/provider/job state.
- Keep `/api/health/` lightweight.
</decisions>

<references>
## Canonical References

- `.planning/PROJECT.md`
- `.planning/ROADMAP.md`
- `.planning/REQUIREMENTS.md`
- `.planning/STATE.md`
- `.planning/codebase/ARCHITECTURE.md`
- `.planning/codebase/INTEGRATIONS.md`
- `.planning/codebase/CONCERNS.md`
- `.planning/codebase/TESTING.md`
- `docs/operations/beta-release-gate.md`
- `docs/operations/backend-regression-suite.md`

## Key Source Files

- `scripts/vps-backup.sh`
- `scripts/release-gate-smoke.py`
- `apps/api/core/status.py`
- `apps/api/core/services.py`
- `apps/api/core/models.py`
- `apps/api/core/tasks.py`
- `apps/api/config/settings.py`
- `apps/api/core/tests/`
- `infra/docker/compose.prod.yml`
- `.env.example`
</references>
