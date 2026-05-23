# MinIO Object Storage Setup

Scope: Self-hosted MinIO S3-compatible object storage for Khanect Command VPS deployment at `/opt/khanect/projects/command`. Used as backup target for database dumps and future file storage.

## Paths

- App path: `/opt/khanect/projects/command`
- Compose file: `infra/docker/compose.prod.yml`
- Init script: `scripts/minio-init.sh`
- MinIO data volume: `minio_data` (Docker-managed)

## Architecture

MinIO runs as an additional Docker Compose service on the same VPS. All traffic stays localhost — no ports exposed publicly. Backups upload via boto3 (Python) from the VPS host to `127.0.0.1:9000`.

```
Host (cron/systemd timer)
  │
  ├─ pg_dump → /opt/khanect/backups/meeting-ai/
  │
  └─ Python boto3 → http://127.0.0.1:9000
                      │
                      ▼
              MinIO container (minio_data volume)
              Bucket: khanect-prod
                ├─ backups/
                ├─ audio/       (future)
                ├─ artifacts/   (future)
                ├─ exports/     (future)
                └─ media/       (future)
```

## Resource Budget

| Metric | Limit | Notes |
|--------|-------|-------|
| RAM | 512MB | Idle ~200MB |
| CPU | 0.50 vCPU | Burst OK |
| Disk | Shared 62GB free on VPS | MinIO data volume grows with backups |

## Setup (VPS)

### 1. Pull latest code

```bash
cd /opt/khanect/projects/command
# Code is synced via rsync or git pull (repo not cloned on VPS)
```

### 2. Generate credentials and add to VPS `.env`

Generate a strong password:

```bash
openssl rand -hex 32
```

Add to `/opt/khanect/projects/command/.env`:

```bash
MINIO_ROOT_USER=khanect_admin
MINIO_ROOT_PASSWORD=<output-from-openssl>
AWS_ACCESS_KEY_ID=khanect_admin
AWS_SECRET_ACCESS_KEY=<same-password>
AWS_S3_ENDPOINT_URL=http://127.0.0.1:9000
AWS_STORAGE_BUCKET_NAME=khanect-prod
AWS_S3_USE_SSL=False
```

> **Security note**: The `.env` file is outside version control. Do not commit the real password. The `.env.example` file contains placeholder values only.

### 3. Start MinIO

```bash
cd /opt/khanect/projects/command
docker compose -f infra/docker/compose.prod.yml up -d minio
```

Wait for healthy:

```bash
docker compose -f infra/docker/compose.prod.yml ps minio
# Should show "healthy" within 30 seconds
```

### 4. Initialize bucket

```bash
cd /opt/khanect/projects/command
bash scripts/minio-init.sh
```

Expected output:

```
=== MinIO Init ===
Endpoint: http://127.0.0.1:9000
Bucket:   khanect-prod
MinIO reachable. Existing buckets: []
Bucket 'khanect-prod' created.
Verification OK: bucket 'khanect-prod' exists and is accessible.
=== MinIO init complete ===
```

Second run (idempotent):

```
Bucket 'khanect-prod' already exists. Nothing to create.
```

### 5. Verify health

```bash
curl -s http://127.0.0.1:9000/minio/health/live
# Expected: (empty response, HTTP 200)
```

Check MinIO logs:

```bash
docker compose -f infra/docker/compose.prod.yml logs minio --tail=20
```

### 6. Console access (optional)

The MinIO web console is at `http://127.0.0.1:9001` (localhost-only). To view from your local machine, use SSH tunneling:

```bash
ssh -L 9001:127.0.0.1:9001 -i ~/.ssh/codex-hostinger-admin root@194.164.149.3
```

Then open `http://localhost:9001` in your browser. Login with `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD` from `.env`.

### 7. Verify bucket with boto3

```bash
cd /opt/khanect/projects/command
python3 -c "
import boto3, os
s3 = boto3.client('s3',
    endpoint_url='http://127.0.0.1:9000',
    aws_access_key_id='$(grep AWS_ACCESS_KEY_ID .env | cut -d= -f2)',
    aws_secret_access_key='$(grep AWS_SECRET_ACCESS_KEY .env | cut -d= -f2)',
    use_ssl=False)
print([b['Name'] for b in s3.list_buckets()['Buckets']])
"
# Expected: ['khanect-prod']
```

## Rollback

```bash
# Stop and remove MinIO container (data volume preserved)
docker compose -f infra/docker/compose.prod.yml stop minio
docker compose -f infra/docker/compose.prod.yml rm -f minio

# Remove data volume (DESTRUCTIVE — deletes all stored objects)
docker volume rm khanect-meeting-ai_minio_data

# Remove MinIO env vars from .env (optional)
```

## Backup & Restore

### Schedule

Backups run every 6 hours via systemd timer (`khanect-backup-minio.timer`):

```bash
# Install timer (on VPS, as root)
bash scripts/setup-backup-timer.sh

# Check next run
systemctl list-timers khanect-backup-minio.timer

# Trigger manual run
systemctl start khanect-backup-minio.service
```

### Backup Flow

```
vps-backup.sh --no-prune     → pg_dump to /opt/khanect/backups/meeting-ai/
minio-upload.py × 3          → upload .dump, .sha256, .json to MinIO backups/
backup-retention.py          → prune MinIO to 7 daily + 4 weekly
(vps-backup-minio.sh)        → prune local dumps older than 48h, keep last 2
```

### Retention Policy

| Tier | Keep |
|------|------|
| MinIO daily | 7 most recent distinct dates |
| MinIO weekly | 4 most recent distinct ISO weeks (from older dates) |
| Local | Last 2 dumps (any age), delete rest after 48h |

### Restore Verification

Run on VPS:

```bash
cd /opt/khanect/projects/command
bash scripts/restore-test.sh
```

Expected output: JSON with `"status":"ok"`, table counts, SHA256 result.

### Monitoring

Backup health visible at `/admin/monitoring/` (Phase A, Milestone 3).
Backup logs: `journalctl -u khanect-backup-minio.service`

## Troubleshooting

| Symptom | Check |
|---------|-------|
| `minio-init.sh` fails "Cannot reach MinIO" | `docker compose ps minio` — is it running and healthy? |
| `curl` healthcheck returns error | `docker compose logs minio` — check for startup errors |
| boto3 `ClientError` on bucket ops | Verify `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY` match `MINIO_ROOT_USER`/`MINIO_ROOT_PASSWORD` |
| "port already allocated" on start | Check if another service uses port 9000/9001: `ss -tlnp \| grep -E '9000\|9001'` |
| Disk space low | `docker system df` — check MinIO volume size. Prune old backups via retention policy |
| Backup timer not running | `systemctl status khanect-backup-minio.timer` — enable/start if inactive |
| Restore test fails SHA256 | Backup dump corrupted in transit. Re-run backup, check MinIO connectivity |
| Restore test "no backup dump found" | No backups in MinIO yet. Run `vps-backup-minio.sh` manually first |
