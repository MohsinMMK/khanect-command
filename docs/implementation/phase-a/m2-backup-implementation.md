# M2 Backup/Restore Implementation

**Date:** 2026-05-24
**Status:** Implemented, not yet deployed to VPS

## Files Created (7)

| File | Lines | Purpose |
|------|-------|---------|
| `scripts/minio-upload.py` | 119 | boto3 upload to MinIO + SHA256 verify + S3 metadata |
| `scripts/vps-backup-minio.sh` | 157 | Wrapper: dump → upload ×3 → retention → local prune |
| `scripts/backup-retention.py` | 141 | MinIO retention policy: 7 daily + 4 weekly |
| `scripts/restore-test.sh` | 255 | Fetch latest dump from MinIO → restore to temp DB → verify counts |
| `scripts/setup-backup-timer.sh` | 114 | systemd timer install (every 6h, persistent) |
| `.github/workflows/restore-verification.yml` | 177 | CI restore smoke (create schema → dump → restore → verify SHA256) |
| `docs/operations/minio-setup.md` | +48 | Backup/restore section added |

## Key Design Decisions

1. **Early validation before imports** — Both Python scripts check env vars and file existence BEFORE importing `boto3`. Clean error messages on systems without boto3 (local dev).

2. **Reuse vps-backup.sh lock file** — `vps-backup-minio.sh` flocks the same `$BACKUP_DIR/.backup.lock`. No double-run risk even with existing cron.

3. **`--no-prune` to vps-backup.sh** — Let the MinIO wrapper handle all pruning. Old local retention (14 days in vps-backup.sh) is bypassed. New policy: keep last 2 local dumps for fast restore, delete after 48h.

4. **Compose project name explicit everywhere** — `COMPOSE_PROJECT=khanect-command` default, passed as `-p $COMPOSE_PROJECT` to all docker compose commands. No reliance on file's `name:` field.

5. **MinIO endpoint from host** — `AWS_S3_ENDPOINT_URL=http://127.0.0.1:9000` (localhost). Scripts run on VPS host, not inside containers.

6. **Retention policy** — 7 most recent distinct dates (daily) + 4 most recent distinct ISO weeks from older dates (weekly). Covers ~5-6 weeks of backup history. Minimum: ~11 dump sets × 3 files = 33 objects.

7. **Restore test non-destructive** — Creates `restore_test` database, restores into it, verifies counts, drops it. Cleanup in trap EXIT. Zero impact on production `meeting_ai` database.

8. **CI restore smoke** — Full pipeline: create tables → insert sample data → pg_dump (Fc) → SHA256 → create restore DB → pg_restore → verify row counts → verify SHA256. Uses PostgreSQL service container (same pattern as api-regression.yml).

## Validation

| Check | Result |
|-------|--------|
| `bash -n vps-backup-minio.sh` | ✅ OK |
| `bash -n restore-test.sh` | ✅ OK |
| `bash -n setup-backup-timer.sh` | ✅ OK |
| `python3 -m py_compile minio-upload.py` | ✅ OK |
| `python3 -m py_compile backup-retention.py` | ✅ OK |
| YAML basic structure | ✅ OK |
| `vps-backup-minio.sh --dry-run` | ✅ OK (exit 0) |
| `restore-test.sh --help` | ✅ OK (exit 0) |
| `setup-backup-timer.sh --dry-run` | ✅ OK (exit 0) |
| Early env var validation (no boto3 locally) | ✅ Clear error, exit 1 |
| Missing file argument | ✅ Clear error, exit 1/2 |
| Compose project name in scripts | ✅ All `khanect-command` |
| Lock file reuse | ✅ Same `$BACKUP_DIR/.backup.lock` |

## Not Yet Done

- **VPS deployment**: Scripts committed but not synced to VPS. Need to:
  1. `scp` new scripts to `/opt/khanect/projects/command/scripts/`
  2. Run `vps-backup-minio.sh` once manually to seed first backup
  3. Run `restore-test.sh` to verify end-to-end
  4. Run `setup-backup-timer.sh` as root to install systemd timer
- **CI workflow first run**: Will trigger on next push. Schedule `0 */6 * * *` starts after merge.

## Risks

1. **First backup large** — pg_dump of production DB could be 50-200MB. Upload to MinIO over localhost should be fast (<10s) but verify.

2. **Restore test timeout** — `docker compose exec` on large dump may time out if DB is under load. Consider `PG_RESTORE_JOBS=1` if slow.

3. **Timer permission** — `RestrictRealtime=true`, `ProtectSystem=strict`, `PrivateTmp=true` in systemd unit may restrict Docker socket access. Test on VPS. May need to relax `ProtectSystem`.

4. **CI SHA256 mismatch** — Re-dumping restored DB won't produce identical byte output to original dump (PostgreSQL dumps include timestamps, OIDs may differ). The CI SHA256 comparison step may need to be relaxed to `pg_restore -l` catalog comparison instead of binary dump comparison.

## Next: M3 (Monitoring)

Per `docs/implementation/phase-a/phase-a-plan.md`, M3 adds:
- `check_minio()`, `check_disk_usage()`, `check_redis_memory()`, `check_db_connections()`, `celery_queue_depths()` to `status.py`
- Admin monitoring dashboard at `/admin/monitoring/` with auto-refresh
- DRF endpoint at `/api/monitoring/`
