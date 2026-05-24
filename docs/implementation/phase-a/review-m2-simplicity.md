# M2 Backup/Restore — Review Findings

## Correct ✅

- **No django-storages, no mc.** All interactions use boto3 from VPS host. Follows simplified plan.
- **Shell scripts follow vps-backup.sh conventions** — `set -Eeuo pipefail`, `umask 077`, `log()`/`fail()` helpers, ISO-8601 UTC timestamps. `vps-backup-minio.sh`, `restore-test.sh`, `setup-backup-timer.sh` all consistent.
- **Python scripts clean.** `minio-upload.py` and `backup-retention.py` both parse syntax OK, have early env validation, proper error exits.
- **Retention algorithm clear.** `backup-retention.py` — well-commented sections, ISO week grouping, distinct-date semantics. Output includes detail counts.
- **SHA256 integrity chain complete.** Dump → sha256 → upload with metadata → head_object verify. Restore test re-verifies.
- **`minio-setup.md` comprehensive.** Architecture diagram, step-by-step, resource budget, troubleshooting table, rollback instructions.
- **Lock file reuse.** `vps-backup-minio.sh` shares `$BACKUP_DIR/.backup.lock` with `vps-backup.sh` — no double-run possible.

## Blocker 🔴

**None.** All scripts syntax-check, Python compiles clean.

## Notes 🟡

### 1. MinIO client init duplicated 4× — low-friction extraction possible
**Files:** `minio-upload.py:72-77`, `backup-retention.py:65-70`, `restore-test.sh:87-94` (inline), `minio-init.sh:63-71` (inline)

Same 15-line `boto3.client("s3", ...)` block plus `AWS_S3_USE_SSL` boolean conversion repeated in every script. If a 5th script is added, copy-paste risk. Consider `scripts/_minio.py` with a `get_s3_client()` helper. Low priority since each script is standalone (no VPS PYTHONPATH issues), but worth noting for maintainability.

### 2. Compose env_file merge: `.env.example` can shadow missing `.env`
**File:** `infra/docker/compose.prod.yml:119-122`

```yaml
env_file:
  - path: ../../.env.example
  - path: ../../.env
    required: false
```

Docker Compose merges env_file entries left-to-right, later overrides earlier. Since `.env` is `required: false`, if `.env` is accidentally missing/renamed, MinIO silently uses `.env.example` values — including `MINIO_ROOT_PASSWORD=change-me-...`. This is a security footgun on deploy. **Recommend:** swap order (`.env` first with `required: false`, `.env.example` second) so `.env.example` is fallback, not active config. Or remove `.env.example` from `env_file` entirely and let the init script handle validation.

### 3. CI workflow name misleading — tests pg_dump roundtrip, NOT MinIO restore
**File:** `.github/workflows/restore-verification.yml`

This workflow:
- Creates local PG tables + sample data
- Dumps → restores → verifies SHA256 on same runner
- Never touches MinIO

It validates `pg_dump`/`pg_restore` roundtrip integrity. The actual MinIO restore verification lives in `scripts/restore-test.sh` (VPS-only). Name `restore-verification` implies end-to-end MinIO restore test. **Recommend:** rename to `dump-restore-smoke` or similar. Or document clearly: "this CI checks pg_dump format; MinIO restore test runs on VPS via restore-test.sh."

### 4. CI SHA256 comparison may produce false negatives
**File:** `.github/workflows/restore-verification.yml` (last verify step)

Compares SHA256 of `pg_dump original` vs `pg_dump restored`. PostgreSQL dump output can differ across runs (parallel dump ordering, transaction IDs in comments) even with identical data. Same PG version + same data on same runner should be stable, but worth a comment warning. If this flakes, switch to `pg_dump --schema-only` comparison or row-count diff.

### 5. `vps-backup-minio.sh` partial upload: no cumulative error tracking
**File:** `scripts/vps-backup-minio.sh:97-104`

If `.dump` uploads but `.sha256` fails (e.g., transient MinIO error), script logs warning and continues. Backup considered "complete" even with missing verification file. Acceptable for MVP but operator won't know unless they check logs. Consider tracking failures and exiting non-zero if any companion file fails.

### 6. `minio-init.sh` lacks `log()`/timestamp format
**File:** `scripts/minio-init.sh`

Uses plain `echo` — no UTC timestamps like other scripts. Not functionally broken but breaks visual consistency for log aggregation (`journalctl`). Low priority, one-time init script.

### 7. `restore-test.sh` inline Python heredoc — 70+ lines
**File:** `scripts/restore-test.sh:79-147`

Large inline Python block (listing, downloading, SHA256 verify). Works but hard to:
- Syntax-check independently (embedded in bash heredoc)
- Reuse (e.g., if someone wants download-only from MinIO)
- Edit (tab indentation, heredoc quoting)

Consider extracting to `scripts/restore-download.py`. Tradeoff: adds another VPS dependency. For MVP, inline is acceptable.

### 8. `LOCAL_RETENTION_HOURS` asymmetry with `vps-backup.sh`'s `RETENTION_DAYS`
**File:** `scripts/vps-backup-minio.sh:14`

`vps-backup.sh` uses `RETENTION_DAYS` (default 14). `vps-backup-minio.sh` uses `LOCAL_RETENTION_HOURS` (default 48). Neither is in `.env.example`. New operator sees 48h vs 14d and wonders why. Rationale is clear on reading code (local is cache, MinIO is canonical), but deserves a comment in `minio-setup.md`.

### 9. `vps-backup-minio.sh` uses `PROJECT_ROOT` vs `vps-backup.sh`'s `REPO_ROOT`
**File:** `scripts/vps-backup-minio.sh:41` vs `scripts/vps-backup.sh:48`

Naming inconsistency. Both resolve to same path. Cosmetic.

### 10. No `.env.example` entries for backup-tuning vars
**File:** `.env.example`

Missing:
- `BACKUP_DIR` (default: `/opt/khanect/backups/meeting-ai`)
- `MIN_FREE_MB` (default: `2048`)
- `RETENTION_DAYS` (default: `14`)
- `LOCAL_RETENTION_HOURS` (default: `48`)

All have sane defaults in scripts. Adding to `.env.example` as commented-out options would help tunability discovery.

## Summary

| Area | Verdict |
|------|---------|
| Follows simplified plan | ✅ |
| Shell conventions | ✅ (1 cosmetic, 1 init script inconsistency) |
| Python cleanliness | ✅ |
| DRY violations | 🟡 boto3 client init ×4, acceptable |
| Retention algorithm | ✅ clear + well-commented |
| CI workflow | 🟡 name misleading, SHA256 false-negative risk |
| minio-setup.md | ✅ comprehensive |
| Over-engineering | None |
| Missing error handling | 🟡 partial upload tracking |
| Operator clarity | 🟡 compose env merge footgun, LOCATION_RETENTION asymmetry |

**Overall: solid, ship-ready for MVP.** The 🟡 notes are friction points, not blockers. Blocker candidate: compose `env_file` merge order (#2) — if `.env` is accidentally missing, MinIO runs with placeholder passwords. Worth fixing before production users.
