# Backup/Restore Proof Runbook

**Status:** ready for approved execution  
**Scope:** PostgreSQL database backup proof for beta operations  
**Safety rule:** never restore into production database. Restore proof must use unique temporary database created by `scripts/release-gate-smoke.py` or disposable target.

## Purpose

Prove current database backup can be verified and restored without changing production data. Use this before beta users and keep evidence with release-gate records.

## Tools

- `scripts/vps-backup.sh` creates PostgreSQL custom-format dump plus `.sha256` and `.json` metadata.
- `scripts/release-gate-smoke.py` runs non-destructive restore drill and emits `backup_restore` evidence JSON plus named `backup_restore` PASS/FAIL summary.

## Prerequisites

- Run from repository root on approved local/private Compose host.
- Docker Compose stack is already running.
- Compose file points at intended private deployment.
- Operator has write access to selected backup directory.
- Do not run public exposure, DNS, proxy, TLS, firewall, or production DB restore changes.

## Backup artifacts created by `scripts/vps-backup.sh`

Default command:

```bash
COMPOSE_FILE=infra/docker/compose.prod.yml \
BACKUP_DIR=/opt/khanect/backups/meeting-ai \
scripts/vps-backup.sh --no-prune
```

Expected artifacts:

- `meeting-ai-db-<timestamp>.dump` - PostgreSQL custom-format dump.
- `meeting-ai-db-<timestamp>.dump.sha256` - checksum file.
- `meeting-ai-db-<timestamp>.dump.json` - metadata with `created_at`, `compose_file`, `database`, `user`, `size_bytes`, `sha256`, and `format`.

Expected PASS signals:

- Backup script logs `backup_created=<path>`.
- Dump is non-empty.
- `pg_restore -l` catalog verification succeeds.
- Checksum file and metadata match dump.

## Restore drill from generated backup

Use this when proof should create fresh backup, restore into temporary DB, then clean up.

```bash
python scripts/release-gate-smoke.py \
  --compose-file infra/docker/compose.prod.yml \
  --restore-drill-only \
  --backup-dir /opt/khanect/backups/meeting-ai \
  --keep-backup
```

What happens:

1. `scripts/release-gate-smoke.py` calls `scripts/vps-backup.sh --no-prune`.
2. Dump checksum is verified from `.sha256`.
3. Metadata is verified from `.json`.
4. Dump catalog is verified with `pg_restore -l`.
5. Unique temporary DB named `meeting_ai_restore_gate_<timestamp>_<suffix>` is created.
6. Dump is restored into temporary DB only.
7. `core_workspace`, `core_meeting`, and `django_migrations` row counts are collected.
8. Temporary DB is dropped unless `--restore-drill-keep-db` is set.
9. JSON output includes `backup_restore` and `checks`.

Expected summary:

```text
Release gate summary
PASS backup_restore: restore drill passed
```

## Restore drill from existing dump path

Use this when backup already exists and should be proven without generating new backup.

```bash
python scripts/release-gate-smoke.py \
  --compose-file infra/docker/compose.prod.yml \
  --restore-drill-only \
  --restore-drill-from-dump /opt/khanect/backups/meeting-ai/meeting-ai-db-YYYYMMDD-HHMMSS-PID.dump
```

For inspection only, keep temporary DB:

```bash
python scripts/release-gate-smoke.py \
  --compose-file infra/docker/compose.prod.yml \
  --restore-drill-only \
  --restore-drill-from-dump /opt/khanect/backups/meeting-ai/meeting-ai-db-YYYYMMDD-HHMMSS-PID.dump \
  --restore-drill-keep-db
```

If `--restore-drill-keep-db` is used, operator must manually drop only that temporary database after inspection:

```bash
docker compose -f infra/docker/compose.prod.yml exec -T \
  -e TEMP_DB=meeting_ai_restore_gate_YYYYMMDD_suffix \
  db sh -lc 'dropdb -U "$POSTGRES_USER" --maintenance-db "$POSTGRES_DB" --if-exists "$TEMP_DB"'
```

## Release gate options used by operators

- `--restore-drill-only` - run only backup/restore proof.
- `--restore-drill-from-dump <path>` - restore proof from existing host-side custom dump.
- `--restore-drill-keep-db` - keep temporary DB for inspection; manual cleanup required.
- `--backup-dir <dir>` - directory for generated backup artifact.
- `--keep-backup` - keep generated backup directory/artifacts.
- `--skip-backup-restore` - skip backup proof during broader release gate only when explicitly accepted.

## Evidence to retain

Save output into `docs/operations/backup-restore-evidence-template.md` copy or release evidence folder:

- Date/time and operator.
- Git commit.
- Host and compose file.
- Exact command.
- Dump path.
- Checksum result.
- Metadata result.
- Catalog verification result.
- Temporary DB name.
- Workspace, meeting, and migration counts.
- Cleanup result.
- Final decision.

## Failure handling

If any check fails:

1. Treat beta release gate as failed.
2. Do not use dump for recovery until cause is fixed.
3. Preserve command output and error text.
4. Verify disk space, Compose target, DB container health, dump path, checksum file, metadata file, and `pg_restore -l` output.
5. Re-run proof only after cause is understood.

## Production safety warning

Never restore into production database. Never run `pg_restore` against `$POSTGRES_DB` for proof. Restore proof is valid only when `temp_db` starts with `meeting_ai_restore_gate_` or target is separately approved disposable infrastructure.
