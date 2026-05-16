# Phase 15 15-04 Worker Handoff

## Implemented

- Hardened `scripts/release-gate-smoke.py` backup/restore drill:
  - release gate now uses `scripts/vps-backup.sh --no-prune` to create host-side backup artifact by default
  - verifies SHA256 sidecar when present
  - verifies JSON metadata when present
  - verifies dump catalog with `pg_restore -l`
  - restores into unique `meeting_ai_restore_gate_<timestamp>_<suffix>` temp DB
  - validates restored `core_workspace`, `core_meeting`, and `django_migrations` counts
  - requires migrations count > 0 for pass
  - drops temp DB by default
  - uses `$POSTGRES_USER`/`$POSTGRES_DB` from db container, no hard-coded DB/user
  - uses `--maintenance-db "$POSTGRES_DB"` for temp DB create/drop
- Added release-gate CLI flags:
  - `--restore-drill-only`
  - `--restore-drill-from-dump PATH`
  - `--restore-drill-keep-db`
  - `--backup-dir PATH`
  - `--keep-backup`
  - `--skip-backup-restore`
- Updated docs:
  - `docs/implementation/release-gate.md`
  - `docs/implementation/vps-backups.md`
- Clarified that full release gate creates normal smoke data in target DB; restore-only mode is the non-destructive backup-artifact drill.

## Validation

Local/static:
- `python -m py_compile scripts/release-gate-smoke.py` -> OK
- `python scripts/release-gate-smoke.py --help` -> OK
- `bash -n scripts/vps-backup.sh` -> OK
- `cd apps/web && npm run test:phase12` -> OK

VPS after explicit approval:
- Synced code to `/opt/khanect/infra/meeting-ai`.
- Backup created before sync: `/opt/khanect/backups/meeting-ai-before-phase15-04-20260516-171742.tgz`.
- Used retained backup artifact:
  - `/opt/khanect/backups/meeting-ai/meeting-ai-db-20260516-113527-3968364.dump`
- Restore-only drill command passed:
  - `python3 scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml --restore-drill-only --restore-drill-from-dump <dump>`
  - Result summary: `restored=True sha=True metadata=True catalog=True migration_count=24 cleanup=dropped`
- Full release gate command passed:
  - `python3 scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml`
  - Result summary: `restored=True sha=True metadata=True catalog=True migration_count=24 cleanup=dropped backup_generated=True`
  - Health/status: `overall=degraded`, worker `ok`, worker count `1`
- Temp DB cleanup check: no `meeting_ai_restore_gate_%` databases remain.
- Disk after validation: `38G/96G` used, `59G` available, `40%`.
- No service restart, no `docker compose down`, no volume changes, no production restore/drop.

## Subagents

- Planner and context-builder used for 15-04 design.
- Reviewers found blockers:
  - `--skip-backup-restore` gate behavior
  - optional sidecar handling for retained dump
  - cleanup needed around verification failures
  - `createdb/dropdb` needed `--maintenance-db "$POSTGRES_DB"`
  - docs needed to distinguish full smoke data mutations from restore-only drill
- All reviewer blockers fixed.
- Final reviewer returned no blockers.

## Recommended Next Step

Phase 15 complete. Next GSD step: final v1.1 wrap-up/review, documentation pass, and decide whether to create a commit/release checkpoint.
