# M2 Backup/Restore — Reviewer Fixes Applied

**Date:** 2026-05-24
**Fixes applied:** 6 of 7 (F6 skipped with explanation)

---

## Fix B1: Lock deadlock removed (BLOCKER)
**File:** `scripts/vps-backup-minio.sh`
**Change:**
- Removed `LOCK_FILE="$BACKUP_DIR/.backup.lock"` variable definition
- Removed `exec 9>"$LOCK_FILE"` and `flock -n 9` block
- Replaced with comment: "Lock is handled by vps-backup.sh (flock). Upload/retention are idempotent. Systemd Type=oneshot prevents concurrent timer runs."
**Reason:** Wrapper held flock when calling vps-backup.sh → child would deadlock trying to acquire same lock. Wrapper doesn't need its own lock — child handles mutual exclusion.

---

## Fix B2: CI SHA256 comparison removed (BLOCKER)
**File:** `.github/workflows/restore-verification.yml`
**Change:**
- Renamed workflow: `name: Restore Verification` → `name: Dump-Restore Smoke`
- Replaced "Verify SHA256 after restore" step (re-dump + SHA256 comparison) with "Verify catalog integrity" step (`pg_restore -l`)
**Reason:** `pg_dump -Fc` output is non-deterministic (timestamps, OIDs differ between dumps). SHA256 of original vs re-dump would always fail. Catalog verification + row counts provide sufficient integrity check.

---

## Fix F3: vps-backup.sh missing `-p` flag
**File:** `scripts/vps-backup.sh`
**Change:**
- Added `COMPOSE_PROJECT="${COMPOSE_PROJECT:-khanect-command}"` (line 36)
- All `docker compose -f "$COMPOSE_FILE" exec` → `docker compose -p "$COMPOSE_PROJECT" -f "$COMPOSE_FILE" exec` (lines 85, 89, 93-94)
**Reason:** Without `-p`, Docker Compose derives project name from file's `name: khanect-meeting-ai`. Actual VPS project is `khanect-command`. Mismatch would cause "no such service" errors.

---

## Fix F4: Credentials leaked via command-line args
**Files:** `scripts/restore-test.sh`, `scripts/minio-init.sh`
**Change:**
- `restore-test.sh`: Changed `python3 - "$AWS_S3_ENDPOINT_URL" "$AWS_ACCESS_KEY_ID" "$AWS_SECRET_ACCESS_KEY" "$AWS_STORAGE_BUCKET_NAME" "$TEMP_DIR" "$PREFIX" "$META_FILE"` → `python3 - "$TEMP_DIR" "$PREFIX" "$META_FILE"` (only 3 non-sensitive args)
- `minio-init.sh`: Changed `python3 - "$AWS_S3_ENDPOINT_URL" "$AWS_ACCESS_KEY_ID" "$AWS_SECRET_ACCESS_KEY" "$AWS_STORAGE_BUCKET_NAME"` → `python3 - "$AWS_STORAGE_BUCKET_NAME"` (only bucket name)
- Python code updated to read secrets from `os.getenv()` instead of `sys.argv`
**Reason:** Shell arguments visible in `ps aux`. Secrets should only travel through environment variables.

---

## Fix F5: `set -a` exports all .env secrets
**Files:** `scripts/vps-backup-minio.sh`, `scripts/restore-test.sh`, `scripts/minio-init.sh`
**Change:** Replaced `set -a; source .env; set +a` with:
```bash
if [[ -f "$PROJECT_ROOT/.env" ]]; then
  source "$PROJECT_ROOT/.env" 2>/dev/null || true
fi
export AWS_S3_ENDPOINT_URL="${AWS_S3_ENDPOINT_URL:-}"
export AWS_ACCESS_KEY_ID="${AWS_ACCESS_KEY_ID:-}"
export AWS_SECRET_ACCESS_KEY="${AWS_SECRET_ACCESS_KEY:-}"
export AWS_STORAGE_BUCKET_NAME="${AWS_STORAGE_BUCKET_NAME:-}"
```
**Reason:** `set -a` auto-exports ALL vars (POSTGRES_PASSWORD, DJANGO_SECRET_KEY, MINIO_ROOT_PASSWORD) to every subprocess. Explicit export limits exposure to only MinIO vars needed.

---

## Fix F6: Compose env_file merge order — SKIPPED
**File:** `infra/docker/compose.prod.yml` (minio service)
**Reason for skip:** Docker Compose merges env_file entries left-to-right with **later files overriding earlier ones**. Current order (`.env.example` first, `.env` second) means `.env` overrides `.env.example` — already correct. Swapping would cause `.env.example` to override `.env` (broken). Current order matches db service pattern. No change needed.

---

## Fix F7: boto3 timeouts
**Files:** `scripts/minio-upload.py`, `scripts/backup-retention.py`, `scripts/restore-test.sh` (inline Python), `scripts/minio-init.sh` (inline Python)
**Change:** Added to all boto3 client instances:
```python
from botocore.config import Config

s3 = boto3.client(
    "s3",
    ...existing args...,
    config=Config(
        connect_timeout=10,
        read_timeout=60,
        retries={"max_attempts": 2},
    ),
)
```
**Reason:** No timeout = indefinite hang if MinIO unreachable. 10s connect + 60s read + 2 retries provides bounded failure window within systemd's `TimeoutStartSec=1800`.

---

## Validation

| Check | Result |
|-------|--------|
| `bash -n scripts/vps-backup-minio.sh` | ✅ OK |
| `bash -n scripts/vps-backup.sh` | ✅ OK |
| `bash -n scripts/restore-test.sh` | ✅ OK |
| `bash -n scripts/minio-init.sh` | ✅ OK |
| `bash -n scripts/setup-backup-timer.sh` | ✅ OK |
| `python3 -m py_compile scripts/minio-upload.py` | ✅ OK |
| `python3 -m py_compile scripts/backup-retention.py` | ✅ OK |
| CI YAML structure | ✅ OK (catalog integrity step present, SHA256 step removed) |
| Wrapper lock removed | ✅ No `exec 9>`, no `flock -n`, no `LOCK_FILE` |
| vps-backup.sh `-p` flag | ✅ All 4 `docker compose` calls use `-p "$COMPOSE_PROJECT"` |
| No secrets in sys.argv | ✅ restore-test.sh: `sys.argv[1:4]` (temp_dir, prefix, meta_file); minio-init.sh: `sys.argv[1]` (bucket_name only) |
| `set -a` removed from all scripts | ✅ 0 occurrences |
| boto3 Config imported | ✅ 4 files: minio-upload.py, backup-retention.py, restore-test.sh, minio-init.sh |
| `--no-prune` supported in vps-backup.sh | ✅ Exists (line 24, gated by `$PRUNE`) |

## Files Changed
- `scripts/vps-backup-minio.sh` — B1 (lock removal) + F5 (explicit exports)
- `scripts/vps-backup.sh` — F3 (`-p` flag, COMPOSE_PROJECT)
- `scripts/restore-test.sh` — F4 (secrets in env) + F5 (explicit exports) + F7 (boto3 timeout)
- `scripts/minio-init.sh` — F4 (secrets in env) + F5 (explicit exports) + F7 (boto3 timeout)
- `scripts/minio-upload.py` — F7 (boto3 timeout)
- `scripts/backup-retention.py` — F7 (boto3 timeout)
- `.github/workflows/restore-verification.yml` — B2 (remove SHA256 comparison, rename)

## Not Deployed to VPS
All fixes local only. VPS still has original M2 scripts. Redeploy required before first backup run.

## Fixes Not Applied
- **F6 (env_file merge order):** Skipped. Current order (`.env.example` first, `.env` second) is correct per Docker Compose merge semantics (later overrides earlier). Swapping would break `.env` precedence.
