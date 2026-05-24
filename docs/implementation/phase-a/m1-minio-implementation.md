# M1 MinIO Implementation — Complete

**Date:** 2026-05-24
**Status:** All 4 tasks implemented, validated.

---

## Files Changed/Created

| Action | File | Lines |
|--------|------|-------|
| MODIFIED | `infra/docker/compose.prod.yml` | +22 lines (minio service + volume) |
| MODIFIED | `.env.example` | +9 lines (MinIO + boto3 env vars) |
| CREATED | `scripts/minio-init.sh` | 96 lines (bucket init using boto3) |
| CREATED | `docs/operations/minio-setup.md` | 171 lines (VPS deploy guide) |

## What Was Implemented

### T1: MinIO Compose Service
Added `minio` service to `infra/docker/compose.prod.yml`:
- Image: `minio/minio:latest`
- Command: `server /data --console-address ":9001"`
- Ports: `127.0.0.1:9000:9000` (API) + `127.0.0.1:9001:9001` (console) — localhost-only
- Auth: `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD` from `.env` via `env_file`
- Volume: `minio_data:/data` (declared in volumes section)
- Healthcheck: `curl -fsS http://localhost:9000/minio/health/live`
- Resources: 0.50 CPU, 512MB RAM
- Restart: unless-stopped

### T2: MinIO Env Vars
Added to `.env.example`:
- `MINIO_ROOT_USER=khanect_admin`
- `MINIO_ROOT_PASSWORD=change-me-generate-with-openssl-rand-hex-32`
- `AWS_ACCESS_KEY_ID=khanect_admin`
- `AWS_SECRET_ACCESS_KEY=change-me-generate-with-openssl-rand-hex-32`
- `AWS_S3_ENDPOINT_URL=http://127.0.0.1:9000`
- `AWS_STORAGE_BUCKET_NAME=khanect-prod`
- `AWS_S3_USE_SSL=False`

All with comments explaining purpose. Placeholder passwords — real generation via `openssl rand -hex 32` on VPS.

### T3: Bucket Init Script
Created `scripts/minio-init.sh`:
- Shebang + strict mode matching existing `vps-backup.sh` conventions
- Sources `.env` from project root
- Validates `AWS_SECRET_ACCESS_KEY` is set
- Uses Python boto3 inline (no mc binary, no Docker overhead)
- Idempotent: `head_bucket()` → create if 404, skip if exists
- Health verification: `list_buckets()` before and after
- Exit codes: 0 on success, 1 on failure
- Shell syntax validated with `bash -n`

### T4: VPS Deployment Docs
Created `docs/operations/minio-setup.md`:
- 7-step deploy guide (pull code → credentials → start → init → verify health → console access → verify bucket)
- Architecture diagram (host → boto3 → MinIO container)
- Resource budget table
- Rollback section (stop/rm container, delete volume optional)
- Troubleshooting table (4 common failures + checks)
- Security note: `.env` outside version control, `.env.example` has placeholders only

## Validation Results

| Check | Result |
|-------|--------|
| `docker compose config --services` | ✅ All 6 services listed (db, redis, api, minio, web, worker) |
| Compose config valid | ✅ No errors or warnings |
| MinIO ports localhost-only | ✅ `host_ip: 127.0.0.1` on both 9000 and 9001 |
| MinIO RAM cap | ✅ 512MB (536870912 bytes) |
| MinIO healthcheck | ✅ `curl -fsS http://localhost:9000/minio/health/live` with 15s interval |
| Volume declared | ✅ `minio_data` → `/data` |
| Env vars in .env.example | ✅ All 7 MinIO/S3 vars present with comments |
| Shell syntax (`bash -n`) | ✅ Clean, no errors |
| Existing services preserved | ✅ No changes to db, redis, api, worker, web |

## Surprises / New Risks

**None.** Implementation was straightforward. The existing compose patterns were followed exactly:
- Same `env_file` block as other services (`.env.example` + `.env`)
- Same `deploy.resources.limits` format
- Same `restart: unless-stopped`
- Same `healthcheck` pattern with `CMD-SHELL` + `curl`

One note: the resolved Compose config shows ALL `.env.example` vars are injected into the MinIO container (67 env vars total). This is harmless — MinIO only reads `MINIO_ROOT_USER` and `MINIO_ROOT_PASSWORD`. The extra `AWS_*` and other vars are silently ignored.

## Decisions Needing Parent Approval

**None.** All implementation followed the approved plan exactly. No scope changes or unapproved decisions.

## Next: VPS Deploy

To activate MinIO on the production VPS:

```bash
# 1. Sync code
rsync -avz -e "ssh -i ~/.ssh/codex-hostinger-admin" \
  infra/docker/compose.prod.yml \
  .env.example \
  scripts/minio-init.sh \
  docs/operations/minio-setup.md \
  root@194.164.149.3:/opt/khanect/projects/command/

# 2. Add credentials to VPS .env
ssh -i ~/.ssh/codex-hostinger-admin root@194.164.149.3 <<'EOF'
cd /opt/khanect/projects/command
PASSWORD=$(openssl rand -hex 32)
cat >> .env <<INNER_EOF
MINIO_ROOT_USER=khanect_admin
MINIO_ROOT_PASSWORD=$PASSWORD
AWS_ACCESS_KEY_ID=khanect_admin
AWS_SECRET_ACCESS_KEY=$PASSWORD
AWS_S3_ENDPOINT_URL=http://127.0.0.1:9000
AWS_STORAGE_BUCKET_NAME=khanect-prod
AWS_S3_USE_SSL=False
INNER_EOF
echo "Credentials added to .env"

# 3. Start MinIO
docker compose -f infra/docker/compose.prod.yml up -d minio
sleep 15
docker compose -f infra/docker/compose.prod.yml ps minio

# 4. Init bucket
bash scripts/minio-init.sh
EOF
```
