# M1 MinIO — Reviewer Fixes Applied

**Date:** 2026-05-24
**Fixes applied:** 3 of 3

## Changes

### Fix 1: Pin MinIO image tag
**File:** `infra/docker/compose.prod.yml:116`
**Before:** `image: minio/minio:latest`
**After:** `image: minio/minio:RELEASE.2025-09-14T16-31-28Z`
**Reason:** All other services pin versions. `:latest` risks breaking changes on `docker compose pull`.

### Fix 2: Consume AWS_S3_USE_SSL in init script
**File:** `scripts/minio-init.sh:68`
**Before:** `use_ssl=False,`
**After:** `use_ssl=os.getenv("AWS_S3_USE_SSL", "False").lower() == "true",`
**Reason:** Reviewer flagged unused `AWS_S3_USE_SSL` env var. Now consumed — script reads the env var, defaults to `False` if unset.

### Fix 3: Remove hardcoded defaults + validate all required vars
**File:** `scripts/minio-init.sh:43-53`
**Before:**
```bash
AWS_S3_ENDPOINT_URL="${AWS_S3_ENDPOINT_URL:-http://127.0.0.1:9000}"
AWS_ACCESS_KEY_ID="${AWS_ACCESS_KEY_ID:-khanect_admin}"
AWS_SECRET_ACCESS_KEY="${AWS_SECRET_ACCESS_KEY:-}"
AWS_STORAGE_BUCKET_NAME="${AWS_STORAGE_BUCKET_NAME:-khanect-prod}"

if [[ -z "$AWS_SECRET_ACCESS_KEY" ]]; then
  echo "ERROR: AWS_SECRET_ACCESS_KEY is not set. Check your .env file." >&2
  exit 1
fi
```
**After:**
```bash
AWS_S3_ENDPOINT_URL="${AWS_S3_ENDPOINT_URL:-}"
AWS_ACCESS_KEY_ID="${AWS_ACCESS_KEY_ID:-}"
AWS_SECRET_ACCESS_KEY="${AWS_SECRET_ACCESS_KEY:-}"
AWS_STORAGE_BUCKET_NAME="${AWS_STORAGE_BUCKET_NAME:-}"

# Validate all required env vars (no hardcoded defaults — must come from .env)
missing=""
[[ -z "$AWS_S3_ENDPOINT_URL" ]] && missing="$missing AWS_S3_ENDPOINT_URL"
[[ -z "$AWS_ACCESS_KEY_ID" ]] && missing="$missing AWS_ACCESS_KEY_ID"
[[ -z "$AWS_SECRET_ACCESS_KEY" ]] && missing="$missing AWS_SECRET_ACCESS_KEY"
[[ -z "$AWS_STORAGE_BUCKET_NAME" ]] && missing="$missing AWS_STORAGE_BUCKET_NAME"
if [[ -n "$missing" ]]; then
  echo "ERROR: Required env vars not set:$missing. Source .env first or set them explicitly." >&2
  exit 1
fi
```
**Reason:** No hardcoded defaults — all vars must come from `.env`. Validates all 4 required vars, listing each missing one. Clear error message.

## Validation

| Check | Result |
|-------|--------|
| `docker compose config --services` | ✅ 6 services (db, redis, api, minio, web, worker) |
| Image tag pinned | ✅ `minio/minio:RELEASE.2025-09-14T16-31-28Z` |
| `bash -n scripts/minio-init.sh` | ✅ Shell syntax OK |
| Script fails on all vars missing | ✅ Exit 1, lists all 4 missing vars |
| Script fails on partial vars | ✅ Exit 1, lists only missing vars |
| Script passes validation with all vars | ✅ Reaches Python section (local boto3 absent, expected) |
| `use_ssl` consumes env var | ✅ `os.getenv("AWS_S3_USE_SSL", "False").lower() == "true"` |

## Files Changed
- `infra/docker/compose.prod.yml` — 1 line (image tag)
- `scripts/minio-init.sh` — ~15 lines (env var validation + use_ssl)

## Not Deployed to VPS
Fixes are local only. VPS still has old `minio-init.sh` and `:latest` image (already pulled). Recommend redeploying before M2 backup scripts run.
