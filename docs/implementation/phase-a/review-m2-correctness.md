# M2 Backup/Restore — Correctness & Regression Review

**Date:** 2026-05-24
**Reviewer:** Subagent review
**Files reviewed:** 7 new + 2 existing + 1 CI workflow + 1 doc

---

## Blockers (must fix before VPS deploy)

### B1: Lock file deadlock — `vps-backup-minio.sh` calls `vps-backup.sh` while holding same flock

- **File:** `scripts/vps-backup-minio.sh` lines 87–92
- **Evidence:**
  - `vps-backup-minio.sh` L87-89: `exec 9>"$LOCK_FILE"` → `flock -n 9` acquires lock on `$BACKUP_DIR/.backup.lock`
  - `vps-backup-minio.sh` L92: `"$SCRIPT_DIR/vps-backup.sh" --no-prune` — child process inherits fd 9
  - `vps-backup.sh` L64: `exec 9>"$LOCK_FILE"` — this first **closes** inherited fd 9 (refcount drops but parent still holds lock on original open file description), then opens a **new** fd 9
  - `vps-backup.sh` L65: `flock -n 9` — lock still held by parent on **original** open file description → `flock -n` fails with EAGAIN → `vps-backup.sh` exits with "backup already running"
- **Severity:** Blocker. `vps-backup-minio.sh` will never complete. Every run fails at Step 1.
- **Confidence:** High. Unix flock semantics confirmed. Behaviour would manifest immediately on first real VPS run.
- **Fix options:**
  - **A (preferred):** Remove lock from `vps-backup-minio.sh` entirely. `vps-backup.sh` already has its own lock. Upload/retention are idempotent and don't need mutual exclusion. Systemd `Type=oneshot` prevents concurrent timer runs.
  - **B:** Release wrapper lock (close fd 9) before calling `vps-backup.sh`, re-acquire after. But then window exists where another process could run `vps-backup.sh` between release and re-acquire.
  - **C:** Add `--no-lock` flag to `vps-backup.sh` and pass it from wrapper. Wrapper owns the lock for entire flow.

### B2: CI restore-verification SHA256 comparison will always fail

- **File:** `.github/workflows/restore-verification.yml` lines 150–162
- **Evidence:**
  - L110: Dump from `meeting_ai` DB → `sample-dump.dump`
  - L132: Restore to `restore_test` DB
  - L155: Re-dump from `restore_test` DB → `restored-dump.dump`
  - L158–162: Compare SHA256 of original vs re-dump
  - PostgreSQL `pg_dump -Fc` embeds database name in archive header. Original dump contains `meeting_ai`; re-dump contains `restore_test`. Archive creation timestamp also differs. Guaranteed byte-level mismatch.
- **Severity:** Blocker. CI job will always exit 1 (failed) on this step.
- **Confidence:** High. Universally true for `pg_dump -Fc` when source DB name differs.
- **Fix options:**
  - Remove the re-dump SHA256 comparison step entirely. Restore verification via row counts (L135–146) and `pg_restore -l` catalog check is sufficient.
  - Or: restore to same DB name (`meeting_ai`) after dropping it. But `meeting_ai` is the source DB used by service container. Safer to just remove the SHA256 comparison.
  - Or: compare only data-level integrity via `pg_dump --schema-only` or `pg_dump -a` (data-only) checksums.

---

## Warnings (risks to address)

### W1: `vps-backup.sh` has no compose project name — may target wrong project post-M1 deploy

- **Files:**
  - `scripts/vps-backup.sh` L72, L77–78, L82: all `docker compose -f "$COMPOSE_FILE" exec …` — **no `-p` flag, no `COMPOSE_PROJECT` variable**
  - `infra/docker/compose.prod.yml` L1: `name: khanect-meeting-ai`
  - AGENTS.md: "Compose project: `khanect-command`" (container names confirm this)
- **Evidence:** `vps-backup.sh` uses `docker compose -f "$COMPOSE_FILE"` only. Without `-p`, Docker Compose derives project name from the file's `name:` field → `khanect-meeting-ai`. Actual VPS project name is `khanect-command` (from container names `khanect-command-api-1` etc. in AGENTS.md). If `name:` field was added by M1 (not yet deployed), the mismatch hasn't manifested yet. But `vps-backup.sh` will target wrong project after deploy.
- **Severity:** Warning. Hasn't hit production yet (scripts not deployed). `restore-test.sh` already uses `-p $COMPOSE_PROJECT` (L57) — `vps-backup.sh` should match.
- **Fix:** Add `COMPOSE_PROJECT="${COMPOSE_PROJECT:-khanect-command}"` to `vps-backup.sh` and use `-p $COMPOSE_PROJECT` on all `docker compose` commands. Or match the file `name:` to `khanect-command`.

### W2: `minio-upload.py` has no timeout on boto3 client

- **File:** `scripts/minio-upload.py` L63–69 (client init), L74–86 (upload_file)
- **Evidence:** `boto3.client("s3", …)` is created without `config=Config(connect_timeout=…, read_timeout=…)`. If MinIO is unreachable/down, `upload_file` and `head_object` hang until OS-level TCP timeout (~60–120s). No explicit deadline.
- **Severity:** Warning. Network issues on localhost are unlikely, but MinIO container restart during upload could cause indefinite hang. Script runs inside systemd unit with `TimeoutStartSec=1800` (30 min), so 60s hang is survivable. Still bad practice.
- **Fix:** Add `from botocore.config import Config` and pass `config=Config(connect_timeout=10, read_timeout=60, retries={'max_attempts': 2})` to boto3 client.

### W3: `setup-backup-timer.sh` has no systemd availability check

- **File:** `scripts/setup-backup-timer.sh` L100–106 (root check) + L108+ (systemctl calls)
- **Evidence:** Script checks root (L104), then immediately calls `systemctl daemon-reload`. No check for systemd availability (`pidof systemd`, `/run/systemd/system`). Running on non-systemd host produces confusing `systemctl: command not found` or similar.
- **Severity:** Warning. VPS target is Ubuntu 24.04 (systemd). Not a real risk for target environment, but script claims to be general-purpose.
- **Fix:** Add early check: `[[ -d /run/systemd/system ]] || fail "systemd not detected"` after root check.

### W4: `vps-backup-minio.sh` doesn't export `COMPOSE_PROJECT` to child `vps-backup.sh` (but child doesn't use it anyway)

- **File:** `scripts/vps-backup-minio.sh` L40, L92
- **Evidence:** `COMPOSE_PROJECT` is set as shell variable (not exported). Even if exported, `vps-backup.sh` ignores it. Two layers: (a) wrapper doesn't export, (b) child doesn't use. Net effect: `vps-backup.sh` always uses compose file's `name:` field.
- **Severity:** Low. Subsumed by W1. Once W1 is fixed in `vps-backup.sh`, export `COMPOSE_PROJECT` from wrapper with `export COMPOSE_PROJECT`.

---

## Correct (confirmed good)

| Check | Evidence |
|-------|----------|
| `--no-prune` flag exists in `vps-backup.sh` | `scripts/vps-backup.sh` L14 (usage), L23 (parse), L81 (gated by `$PRUNE`). ✅ |
| Lock file path identical | Both use `"$BACKUP_DIR/.backup.lock"`. Same inode. Flock mutual exclusion works for external concurrent calls. ✅ |
| `minio-upload.py` early validation | Args/File/Env vars checked before boto3 import. Clear messages for missing env. ✅ |
| `minio-upload.py` wrong credentials/bucket | `botocore.exceptions.ClientError` caught (L87, L93). ✅ |
| `minio-upload.py` file not found | `os.path.isfile()` check L37. ✅ |
| `minio-upload.py` SHA256 mismatch | Head object metadata vs local `hashlib` comparison L96–101. ✅ |
| `restore-test.sh` MinIO down | Python inline script exits 1 on boto3 errors. `set -e` propagates. ✅ |
| `restore-test.sh` no backups | `if not latest_key: print ERROR; sys.exit(1)` L144–146. ✅ |
| `restore-test.sh` corrupt dump | Step 2 `pg_restore -l` catalog check L140–141. ✅ |
| `restore-test.sh` temp DB collision | `dropdb --if-exists` before `createdb` L149. ✅ |
| `restore-test.sh` cleanup | Trap EXIT cleans temp dir and drops `restore_test` DB L64–70. ✅ |
| `setup-backup-timer.sh` root check | `id -u != 0` check L104. ✅ |
| `setup-backup-timer.sh` idempotent | Overwrites service/timer files. `systemctl enable` is idempotent. ✅ |
| CI PostgreSQL version | `pgvector/pgvector:pg16` — matches `compose.prod.yml` and `api-regression.yml`. ✅ |
| CI PostgreSQL client tools | `postgresql-client-16` matches service container pg16. ✅ |
| Env var names consistent | All 6 scripts use identical var names: `AWS_S3_ENDPOINT_URL`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_STORAGE_BUCKET_NAME`, `AWS_S3_USE_SSL`. Matches `.env.example`. ✅ |
| `backup-retention.py` no backups | `if not objects_by_date: print … ; return` L88–90. ✅ |
| `backup-retention.py` partial objects | Regex matches `.dump`, `.sha256`, `.json` independently. All are pruned together per date. ✅ |
| `backup-retention.py` ISO week edge cases | `date.isocalendar()` handles week 0/53 per Python stdlib. Sorting by `tuple[int, int]` is lexicographically correct. ✅ |
| `restore-test.sh` uses `-p $COMPOSE_PROJECT` | L57: `COMPOSE_ARGS="-p $COMPOSE_PROJECT -f $COMPOSE_FILE"`. ✅ |

---

## Nits (cosmetic / low-priority)

### N1: Fragile quoting in `restore-test.sh` JSON parsing

- **File:** `scripts/restore-test.sh` L82–83
- **Lines:**
  ```bash
  SHA256_OK="$(python3 -c "import json; print(json.load(open('$META_FILE'))['sha256_ok'])")"
  DUMP_FILE="$(python3 -c "import json; print(json.load(open('$META_FILE'))['dump_file'])")"
  ```
- `META_FILE` comes from `mktemp -d` (safe path, no spaces/special chars). Practically fine, but single-quote variables in shell interpolation is fragile pattern.
- **Fix:** Use `python3 -c "import json; print(json.load(open('${META_FILE}'))['sha256_ok'])"` — or pass as argument: `python3 -c "import json,sys; print(json.load(open(sys.argv[1]))['sha256_ok'])" "$META_FILE"`.

### N2: `vps-backup-minio.sh` has unused `COMPOSE_FILE` variable

- **File:** `scripts/vps-backup-minio.sh` L44
- `COMPOSE_FILE` is set but never used directly (wrapper calls `vps-backup.sh` which has its own default). Only used in `--dry-run` log line (L55). Harmless but misleading.

### N3: `backup-retention.py` downloads no objects — purely metadata scan

- **File:** `scripts/backup-retention.py` L54–80
- Only lists keys via `list_objects_v2` and deletes via `delete_object`. Never downloads. Efficient. ✅

---

## Summary

| Severity | Count | IDs |
|----------|-------|-----|
| Blocker | 2 | B1 (lock deadlock), B2 (CI SHA256 mismatch) |
| Warning | 4 | W1 (no `-p` in vps-backup.sh), W2 (no boto3 timeout), W3 (no systemd check), W4 (COMPOSE_PROJECT not exported) |
| Nit | 3 | N1–N3 |

**Verdict:** Do not deploy to VPS before fixing B1 and B2. W1–W4 should be addressed before production reliance on the backup system.
