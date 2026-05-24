# M2 Backup/Restore – Security & Edge Case Review

## BLOCKER

### 1. Lock contention: wrapper holds lock, child script deadlocks
- **Files**: `scripts/vps-backup-minio.sh:101-104` + `scripts/vps-backup.sh:79-82`
- **Symptom**: Backups never execute via `vps-backup-minio.sh`.
- **Root cause**: Both scripts use same lock file (`$BACKUP_DIR/.backup.lock`).
  1. `vps-backup-minio.sh` acquires `flock -n` on fd 9.
  2. Calls `vps-backup.sh --no-prune` as subprocess (line 108).
  3. `vps-backup.sh` does `exec 9>"$LOCK_FILE"` → closes inherited fd 9 (does NOT release parent's lock — fd refers to same open file description) → opens NEW fd 9.
  4. Child's `flock -n 9` fails because parent's lock still held on the file → `fail "backup already running"`.
  5. Wrapper hits `fail "no dump found after vps-backup.sh"` (line 113).
- **Fix options**:
  - (A) `vps-backup-minio.sh` should NOT acquire lock; let child `vps-backup.sh` handle it. Add race window between dump and upload (acceptable — upload is idempotent).
  - (B) Use different lock file names (e.g., `.backup-minio.lock` for wrapper).
  - (C) Source `vps-backup.sh` instead of subprocess, or pass `--skip-lock` env var.

---

## WARNING

### 2. `set -a` exports entire `.env` to child process environments
- **Files**: `vps-backup-minio.sh:78-82`, `restore-test.sh:61-66`, `minio-init.sh:29-33`
- **Pattern**: `set -a; source .env; set +a` exports ALL vars (`POSTGRES_PASSWORD`, `MINIO_ROOT_PASSWORD`, `DJANGO_SECRET_KEY`, `AWS_SECRET_ACCESS_KEY`) to every child process.
- **Impact**:
  - Visible in `/proc/<pid>/environ` while scripts run.
  - Visible in systemd environment via `systemctl show khanect-backup-minio.service`.
  - `docker compose exec` does NOT forward to containers (mitigated).
  - `python3` subprocesses inherit full env; any unhandled exception traceback could leak endpoint URL.
- **Fix**: Export only needed vars explicitly:
  ```bash
  export AWS_S3_ENDPOINT_URL="${AWS_S3_ENDPOINT_URL:-}"
  export AWS_ACCESS_KEY_ID="${AWS_ACCESS_KEY_ID:-}"
  export AWS_SECRET_ACCESS_KEY="${AWS_SECRET_ACCESS_KEY:-}"
  export AWS_STORAGE_BUCKET_NAME="${AWS_STORAGE_BUCKET_NAME:-}"
  ```

### 3. AWS credentials passed as command-line arguments — visible in `ps`
- **Files**: `scripts/restore-test.sh:117`, `scripts/minio-init.sh:47`
- **Pattern**: `python3 - "$AWS_ACCESS_KEY_ID" "$AWS_SECRET_ACCESS_KEY" ...`
- **Impact**: Credentials visible in `ps aux` output to any user during execution.
- **Contrast**: `minio-upload.py` correctly reads secrets from `os.getenv()`.
- **Fix**: Pass only non-sensitive args; let Python read secrets from `os.getenv()`.

### 4. `minio-upload.py` — no retry, abandoned multipart uploads
- **File**: `scripts/minio-upload.py:82-93`
- **Issues**:
  - Single `s3.upload_file()` call, no retry on transient network errors.
  - `upload_file` uses multipart upload internally; on failure, incomplete parts remain in MinIO consuming storage indefinitely.
- **Fix**: Add retry with exponential backoff (3 attempts). Add MinIO lifecycle rule to abort incomplete multipart uploads older than 1 day.

### 5. CI restore verification: SHA256 comparison always fails
- **File**: `.github/workflows/restore-verification.yml:140-155` ("Verify SHA256 after restore" step)
- **Root cause**: `pg_dump -Fc` output is non-deterministic — internal OIDs, toast table references, creation timestamps differ between dumps. Second dump of same DB produces different binary content.
- **Impact**: Step always reports SHA256 mismatch even on perfect restore. False negative.
- **Fix**: Replace with `pg_dump --schema-only` text diff, or rely on row-count + `pg_restore -l` verification already present in prior steps.

### 6. Compose project name mismatch
- **Files**: `scripts/vps-backup-minio.sh:53` (`COMPOSE_PROJECT=khanect-command`) vs `infra/docker/compose.prod.yml:1` (`name: khanect-meeting-ai`)
- **Impact**:
  - `vps-backup-minio.sh` and `restore-test.sh` use `-p khanect-command` (overrides compose `name:`).
  - `vps-backup.sh` does NOT use `-p`, relies on compose file's `name: khanect-meeting-ai`.
  - If running containers are under `khanect-command` (per AGENTS.md), `vps-backup.sh` silently targets wrong project → `docker compose exec` fails.
- **Fix**: Align to one project name. Either update compose `name:` to `khanect-command` or add `-p` to `vps-backup.sh`.

---

## NOTE

### 7. No MinIO disk space check before upload
- `vps-backup-minio.sh` delegates disk check to `vps-backup.sh` (checks `$BACKUP_DIR`, min 2GB). MinIO data volume (`minio_data`) not checked.
- If MinIO storage fills, uploads fail at runtime. Local dump retained — no data loss, only alert noise.

### 8. `pg_dump` has no I/O throttling
- `scripts/vps-backup.sh:98` — plain `pg_dump -Fc` on 2-vCPU VPS. On large databases, could spike I/O and impact production queries.
- Acceptable for MVP. Future: add `--no-sync`, schedule off-peak.

### 9. Hardcoded restore DB name
- `scripts/restore-test.sh:71` — `RESTORE_DB="restore_test"`. No PID/timestamp.
- If two invocations overlap (unlikely for manual script), `createdb` fails. `--if-exists` on cleanup handles most cases. Low risk.

### 10. GNU-specific tooling in `find` pipeline
- `scripts/vps-backup-minio.sh:111` — `find -printf`, `head -z`, `cut -z`, `tr '\0'`. All GNU coreutils extensions.
- Target is Ubuntu 24.04 (GNU) — safe. Would fail on macOS/BSD.

### 11. No trap for SIGINT/SIGTERM — only EXIT
- All scripts use `trap cleanup EXIT`. On `SIGKILL`, trap doesn't run → temp files remain.
- Dot-prefixed temp files cleaned on next successful run during retention pruning. Minor.

### 12. `restore-test.sh` inline Python `sys.argv[1:8]` exact count
- `scripts/restore-test.sh:129` — expects exactly 7 positional args. If any arg contains space, shell tokenization could misalign. Unlikely (mktemp paths no spaces).

---

## What's Correct

- `umask 077` consistently applied — dumps/sha256/json created 600.
- `mktemp` used for temp files in `vps-backup.sh` and `restore-test.sh`.
- `trap cleanup EXIT` properly placed; `restore-test.sh` also drops restore DB.
- `vps-backup.sh` verifies dump non-empty (`-s`), verifies catalog (`pg_restore -l`).
- `set -euo pipefail` ensures wrapper doesn't upload if child backup fails (lock bug aside).
- `minio-upload.py` verifies SHA256 post-upload via `head_object` metadata.
- `backup-retention.py` correct retention math (7 daily + 4 weekly from older dates).
- S3 metadata well under 2KB limit (sha256 64B + size ~10B + created_at ~30B).
- CI workflow uses ephemeral service container; no real credentials exposed.
- `vps-backup-minio.sh` keeps last 2 local dumps regardless of age.
- `flock -n` (non-blocking) correctly prevents concurrent backup runs.
