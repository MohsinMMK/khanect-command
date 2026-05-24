# Review: M1 MinIO Implementation — Simplicity/Maintainability

**Date:** 2026-05-24
**Reviewed:** 4 changed files + 2 plan/implementation docs

---

## Overall Assessment

Implementation is clean, minimal, and follows existing Compose conventions exactly. No django-storages, no mc binary, boto3 from host — matches the simplified plan. 3 warnings, 8 nits. **No blockers.**

---

## Correct ✅

- **Compose config minimal & conventional** — Same `env_file`, `restart`, `healthcheck`, `deploy.resources` patterns as other services. Ports localhost-only (`127.0.0.1`). Volume declared. No extras.
- **No django-storages** — grep confirms zero `django-storages` or `storages` imports in any `.py` file.
- **No mc binary** — init script uses embedded Python boto3 heredoc. No `docker run --rm minio/mc` overhead.
- **Init script idempotent** — `head_bucket()` → 404 → `create_bucket()`. Else "already exists" skip. Final verification step.
- **Init script validation** — env var check for `AWS_SECRET_ACCESS_KEY`, health check before create, exit codes 0/1.
- **Setup doc structure** — Architecture diagram, resource budget, 7-step guide, rollback, troubleshooting. Well organized.
- **Strict shell mode** — `set -Eeuo pipefail`, `umask 077` (matches `vps-backup.sh` conventions).
- **Depends_on correctly omitted** — No `depends_on: minio` on api/worker. Correct: no Django storage integration exists yet.

---

## Warnings ⚠️

### W1: `AWS_S3_USE_SSL` env var unused
- **File:** `.env.example:91`
- **Evidence:** grep shows only `.env.example`, `docs/implementation/phase-a/m1-minio-implementation.md`, `docs/implementation/phase-a/phase-a-plan.md`, `docs/operations/minio-setup.md` reference it. Zero Python files consume it. Init script hardcodes `use_ssl=False`. Compose doesn't use it.
- **Severity:** Warning
- **Impact:** User sets it, nothing reads it. False sense of configuration. If MinIO is ever exposed to non-localhost, hardcoded `False` is a security gap.
- **Fix:** Either consume in init script (`use_ssl=os.getenv("AWS_S3_USE_SSL", "False").lower() == "true"`) or remove from `.env.example`.

### W2: Credential duplication = footgun
- **File:** `.env.example:87-90`
- **Lines:**
  ```
  MINIO_ROOT_USER=khanect_admin
  MINIO_ROOT_PASSWORD=change-me-...
  AWS_ACCESS_KEY_ID=khanect_admin
  AWS_SECRET_ACCESS_KEY=change-me-...
  ```
- **Severity:** Warning
- **Impact:** If user changes `MINIO_ROOT_PASSWORD` but forgets `AWS_SECRET_ACCESS_KEY`, MinIO starts with new password but boto3 tries old one → auth failure. Comment explains they're the same, but nothing enforces consistency.
- **Mitigation (future):** Init script could read `MINIO_ROOT_USER`/`MINIO_ROOT_PASSWORD` directly instead of requiring duplicate `AWS_*` vars. Or at least validate they match.

### W3: Hardcoded default `AWS_ACCESS_KEY_ID` in init script
- **File:** `scripts/minio-init.sh:45`
- **Line:** `AWS_ACCESS_KEY_ID="${AWS_ACCESS_KEY_ID:-khanect_admin}"`
- **Severity:** Warning
- **Impact:** If user customizes MinIO user in `.env` but uses wrong var name (e.g., `MINIO_ACCESS_KEY`), script silently defaults to `khanect_admin`. The `AWS_SECRET_ACCESS_KEY` empty-check on line 49 will still fire — but user gets confusing error about secret key rather than "both key and secret must be set."
- **Fix:** Default both to empty string. Fail explicitly if either is unset. Same for `AWS_S3_ENDPOINT_URL` (line 44).

---

## Nits 🔍

### N1: Verify snippet leaks creds to process list
- **File:** `docs/operations/minio-setup.md:113-122`
- **Issue:** Inline Python command uses `$(grep AWS_ACCESS_KEY_ID .env | cut -d= -f2)` in shell. Credentials visible in `/proc/*/cmdline` and `ps aux`.
- **Severity:** Nit (it's a manual verification snippet, not automated)
- **Fix:** Add `# Security: this leaks creds to process list. Prefer minio-init.sh or use read -s approach.`

### N2: No boto3 dependency check in setup doc
- **File:** `docs/operations/minio-setup.md` (Step 4)
- **Issue:** Script assumes host has boto3. Script's usage() mentions it. Setup doc doesn't remind user to verify `python3 -c "import boto3"` before running init script.
- **Severity:** Nit
- **Fix:** Add prerequisite check to Step 4.

### N3: Bucket name vs compose project name mismatch
- **Compose:** `name: khanect-meeting-ai` → volumes prefixed `khanect-meeting-ai_*`
- **Bucket:** `khanect-prod`
- **Repo/docs:** Refer to "Khanect Command"
- **Severity:** Nit — confusing for new dev figuring out which name to use where.
- **Suggestion:** Rename bucket to `khanect-meeting-ai` or `command-prod` for consistency. Not blocking.

### N4: Architecture diagram shows unimplemented prefix structure
- **File:** `docs/operations/minio-setup.md:25-30`
- **Issue:** Shows `backups/`, `audio/`, `artifacts/`, `exports/`, `media/` in diagram. Init script only creates bucket — no prefix objects. S3 prefixes are implicit (no creation needed), but user may look in console and find empty bucket with no "folders."
- **Severity:** Nit
- **Fix:** Add note: "Prefixes (backups/, audio/, etc.) are implicit in S3 — they appear automatically when first object is uploaded to that path."

### N5: Setup doc references future pg_dump pipeline
- **File:** `docs/operations/minio-setup.md:21`
- **Line:** `Host (cron/systemd timer) → pg_dump → /opt/khanect/backups/meeting-ai/`
- **Issue:** This pipeline doesn't exist yet (Phase A Tasks 7–10 are unimplemented). Doc reads as if it's operational now.
- **Severity:** Nit
- **Fix:** Mark as "Future" or "(pending Phase A backup tasks)" in diagram.

### N6: `AWS_STORAGE_BUCKET_NAME` naming convention
- **File:** `.env.example:90`
- **Issue:** `AWS_STORAGE_BUCKET_NAME` is django-storages naming convention. Since django-storages is explicitly NOT used, this is misleading. Suggests future django-storages integration that was rejected.
- **Severity:** Nit
- **Fix:** Rename to `MINIO_BUCKET` or `S3_BUCKET_NAME`. The init script already defaults internally — no impact on script logic.

### N7: No temp file cleanup on error in heredoc
- **File:** `scripts/minio-init.sh:54` (heredoc start)
- **Issue:** If Python script fails mid-execution (e.g., network timeout), the heredoc temp file is cleaned by bash automatically. Not a real problem. But `set -Eeuo pipefail` + heredoc in a script that also sources `.env` with `set -a` → all sourced vars exported to Python subprocess. Minor env pollution (67 vars) but harmless.
- **Severity:** Nit

### N8: Init script passes args as positional (4 args)
- **File:** `scripts/minio-init.sh:57`
- **Line:** `python3 - "$AWS_S3_ENDPOINT_URL" "$AWS_ACCESS_KEY_ID" "$AWS_SECRET_ACCESS_KEY" "$AWS_STORAGE_BUCKET_NAME" <<'PYEOF'`
- **Issue:** If any arg contains spaces (unlikely for endpoint/key/bucket), this breaks. Low risk. Using `os.environ` in Python would be cleaner.
- **Severity:** Nit

---

## Plan Compliance

| Phase A Requirement | Implemented? | Notes |
|---|---|---|
| `AWS_S3_ADDRESSING_STYLE=path` | ❌ Omitted | Needed only for django-storages. Correctly dropped. |
| `USE_S3_STORAGE=0` | ❌ Omitted | Same — only relevant if django-storages used. |
| `apps/api/config/settings.py` changes | ❌ Omitted | django-storages settings not added. Correct per simplified plan. |
| `mc` client via Docker | ❌ Replaced | Use boto3 from host instead. Correct per simplified plan. |
| `depends_on: minio` for api/worker | ❌ Omitted | Correct — no Django storage integration yet. |

**Verdict:** Cleanly matches the simplified plan. All deviations are intentional and correct.

---

## Summary

```
Blockers:   0
Warnings:   3  (W1 unused env var, W2 credential dup, W3 hardcoded defaults)
Nits:       8  (doc gaps, naming, future refs)
```

Implementation is solid. All warnings are fixable in <5 minutes. Ship it.
