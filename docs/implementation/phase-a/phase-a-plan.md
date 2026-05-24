# Implementation Plan — Phase A: Object Storage + Backup/Restore + Monitoring

## Goal
Add self-hosted MinIO object storage, automated 6-hour backups with retention to MinIO, restore verification, and a monitoring dashboard in Django admin — all on existing VPS without external services.

---

## Tasks

### 1. Add MinIO service to production Docker Compose
- **File**: `infra/docker/compose.prod.yml`
- **Changes**:
  - Add `minio` service:
    - Image: `minio/minio:RELEASE.2025-09-14T16-31-28Z` (or latest stable)
    - Command: `server /data --console-address ":9001"`
    - Environment: `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD` from `.env`
    - Volumes: `minio_data:/data`
    - Ports: `127.0.0.1:9000:9000`, `127.0.0.1:9001:9001` (API + Console, localhost only)
    - Healthcheck: `curl -fsS http://localhost:9000/minio/health/live`
    - Deploy resources: `memory: 512M`, `cpus: "0.50"`
  - Add `minio_data` to volumes section
  - Add `minio` to `api` and `worker` `depends_on` (at minimum `service_started`)
- **Acceptance**: `docker compose -f infra/docker/compose.prod.yml config` validates. MinIO starts, healthcheck passes.

### 2. Add MinIO env vars
- **File**: `.env.example`
- **Changes**: Add:
  ```
  MINIO_ROOT_USER=khanect_admin
  MINIO_ROOT_PASSWORD=<generate-strong-password>
  AWS_ACCESS_KEY_ID=khanect_admin
  AWS_SECRET_ACCESS_KEY=<same-as-MINIO_ROOT_PASSWORD>
  AWS_S3_ENDPOINT_URL=http://minio:9000
  AWS_STORAGE_BUCKET_NAME=khanect-prod
  AWS_S3_USE_SSL=False
  AWS_S3_ADDRESSING_STYLE=path
  ```
- **File**: `apps/api/config/settings.py`
- **Changes**: Add env-backed settings for S3/MinIO (see Task 3)
- **Note**: On VPS, `.env` must be updated with matching values. Use `openssl rand -hex 32` for password.

### 3. Add django-storages + boto3 dependencies
- **File**: `apps/api/pyproject.toml`
- **Changes**: Add to `dependencies`:
  - `"django-storages[s3]>=1.14.6,<1.15"`
  - `"boto3>=1.36,<1.38"` (pulled in by django-storages[s3] anyway; pin it)
- **Acceptance**: `uv sync` succeeds inside api container.

### 4. Configure Django storage backends
- **File**: `apps/api/config/settings.py`
- **Changes** (append after `MEDIA_ROOT`):
  ```python
  # S3-compatible object storage (MinIO)
  AWS_ACCESS_KEY_ID = os.getenv("AWS_ACCESS_KEY_ID", "")
  AWS_SECRET_ACCESS_KEY = os.getenv("AWS_SECRET_ACCESS_KEY", "")
  AWS_STORAGE_BUCKET_NAME = os.getenv("AWS_STORAGE_BUCKET_NAME", "khanect-prod")
  AWS_S3_ENDPOINT_URL = os.getenv("AWS_S3_ENDPOINT_URL", "http://minio:9000")
  AWS_S3_USE_SSL = env_bool("AWS_S3_USE_SSL", False)
  AWS_S3_ADDRESSING_STYLE = os.getenv("AWS_S3_ADDRESSING_STYLE", "path")
  AWS_DEFAULT_ACL = None
  AWS_QUERYSTRING_AUTH = False
  AWS_S3_FILE_OVERWRITE = False
  # Storage backends — each uses folder prefix in bucket
  DEFAULT_FILE_STORAGE = "core.storage.MediaStorage"
  ```
- **New file**: `apps/api/core/storage.py`
- **Contents**:
  ```python
  from storages.backends.s3boto3 import S3Boto3Storage

  class MediaStorage(S3Boto3Storage):
      location = "media"

  class AudioStorage(S3Boto3Storage):
      location = "audio"

  class ArtifactStorage(S3Boto3Storage):
      location = "artifacts"

  class ExportStorage(S3Boto3Storage):
      location = "exports"

  class BackupStorage(S3Boto3Storage):
      location = "backups"
  ```
- **Note**: AudioChunk.storage_path field keeps path; actual file read/write uses `AudioStorage`. Update any file-access code paths accordingly — keep backward compat for local `MEDIA_ROOT` fallback via env toggle `USE_S3_STORAGE=1`.

### 5. Add S3 toggle + local fallback
- **File**: `apps/api/config/settings.py`
- **Changes**: Add `USE_S3_STORAGE = env_bool("USE_S3_STORAGE", False)`. When `False`, `DEFAULT_FILE_STORAGE` stays `django.core.files.storage.FileSystemStorage`. When `True`, use the S3 storages from Task 4.
- **File**: `.env.example` — add `USE_S3_STORAGE=0` (off by default locally; VPS `.env` sets `USE_S3_STORAGE=1`).
- **Acceptance**: Local dev unchanged. VPS with `USE_S3_STORAGE=1` writes to MinIO.

### 6. Bucket initialization script
- **New file**: `scripts/minio-init.sh`
- **Purpose**: Run once on VPS to create `khanect-prod` bucket and set up folder structure (`audio/`, `artifacts/`, `exports/`, `backups/`, `media/`).
- **Implementation**: Use `mc` (MinIO Client) via Docker:
  ```bash
  docker run --rm --network khanect-command_default \
    --entrypoint "" minio/mc \
    sh -c "mc alias set local http://minio:9000 \$MINIO_ROOT_USER \$MINIO_ROOT_PASSWORD && \
           mc mb --ignore-existing local/khanect-prod"
  ```
- **Acceptance**: Script runs idempotently (--ignore-existing). Run once as part of VPS deployment.

### 7. Extend backup script to upload to MinIO
- **File**: `scripts/vps-backup.sh` (modify) OR create new `scripts/vps-backup-minio.sh`
- **Prefer**: New script `scripts/vps-backup-minio.sh` that wraps existing `vps-backup.sh` then uploads.
- **Changes**:
  - After successful dump creation, upload `.dump`, `.sha256`, `.json` to `backups/` prefix in MinIO bucket using `mc cp`.
  - Tag uploaded objects with timestamp metadata via `mc tag set`.
  - Prune old MinIO backups by retention policy: keep 7 most recent daily (by date prefix grouping), 4 most recent weekly.
  - Re-use `mc` from Docker (no host install needed): `docker run --rm -v $BACKUP_DIR:/backups --network khanect-command_default minio/mc ...`
- **Acceptance**: Run script, verify objects appear in MinIO `backups/` prefix.

### 8. Restore verification script
- **New file**: `scripts/restore-test.sh`
- **Purpose**: Pull latest dump from MinIO `backups/`, restore to temporary DB, verify row counts for key tables, report success/failure.
- **Steps**:
  1. Use `mc` to list and fetch latest `meeting-ai-db-*.dump` from `khanect-prod/backups/`.
  2. Create temp DB: `createdb -U $POSTGRES_USER meeting_ai_restore_test`.
  3. `pg_restore` into temp DB.
  4. Row-count verification: `core_workspace`, `core_meeting`, `core_transcriptsegment`, `core_jobrun`, `core_outboxevent`, `core_providerhealth`, `core_audiochunk`. Compare with production counts (must be >=0, non-null).
  5. SHA256 verification against `.sha256` companion file.
  6. `pg_restore -l` catalog integrity check.
  7. Drop temp DB.
  8. Output JSON result: `{"status":"ok"|"failed","tables":{...},"sha256_ok":true|false}`.
  9. Exit code 0 on ok, 1 on failure.
- **Acceptance**: Run manually on VPS. Script outputs valid JSON, exits 0.

### 9. Cron schedule for 6-hour backups
- **New file**: `scripts/setup-backup-cron.sh`
- **Purpose**: Install crontab entry on VPS host.
- **Cron line**: `0 */6 * * * /opt/khanect/projects/command/scripts/vps-backup-minio.sh >> /var/log/khanect-backup.log 2>&1`
- **Alternative**: systemd timer (per existing docs pattern in `vps-backups.md`). Create `khanect-meeting-ai-backup-minio.service` + `.timer` with `OnCalendar=*-*-* 0/6:00:00`. Prefer systemd timer for journald integration.
- **Acceptance**: `systemctl list-timers` shows next run within 6 hours. Run once manually to verify.

### 10. Backup retention policy in minio-upload script
- **File**: `scripts/vps-backup-minio.sh` (new)
- **Implementation**:
  - After upload, list all objects in `backups/` with `mc ls --recursive`.
  - Group by date (from filename `YYYYmmdd` prefix).
  - Keep: 7 most recent distinct dates (daily), plus 4 most recent distinct ISO week numbers among older dates (weekly).
  - Delete objects beyond retention via `mc rm`.
  - Skip if fewer than retention minimum.
- **Acceptance**: After 8 days of backups, only 7 daily + 0 weekly exist. After 5 weeks, 7 daily + 4 weekly exist.

### 11. Add MinIO health + disk usage to status.py
- **File**: `apps/api/core/status.py`
- **Changes**:
  - Add `check_minio()` function: hit MinIO health endpoint `http://minio:9000/minio/health/live` via `httpx` or `urllib`. Return `{"status":"ok"|"down","latency_ms":...}`.
  - Add `check_disk_usage()` function: use `shutil.disk_usage(settings.MEDIA_ROOT)` or `/data`. Return `{"status":"ok"|"warning"|"critical","used_percent":...,"free_gb":...}`. Warning at 70%, critical at 85%.
  - Add `check_redis_memory()`: use Redis `INFO memory` to get `used_memory_human`, `used_memory_peak_human`, `maxmemory_human`.
  - Add `check_db_connections()`: run `SELECT count(*) FROM pg_stat_activity`. Return count + status.
  - Add `celery_queue_depths()`: use Celery inspect to get queue lengths per queue. Fall back to counting JobRun rows by job_type if inspect unavailable.
  - Integrate all into `build_status()` and `build_readiness()`.
  - Add `EXPECTED_PROVIDERS` entry for `minio`.
- **Acceptance**: `GET /api/status/` returns `minio`, `disk`, `redis_memory`, `db_connections`, `queue_depths` in payload.

### 12. Monitoring dashboard — Django admin view
- **New file**: `apps/api/core/templates/admin/monitoring.html`
- **Contents**: Plain HTML table with:
  - **Infrastructure**: DB (connections/status/latency), Redis (memory usage/status/latency), Disk (used%/free GB/status), MinIO (status/latency), Worker (count/status/latency)
  - **Queues**: Per-queue depth + dead-letter counts (stt, llm, research, artifacts, outbox, maintenance, default)
  - **Providers**: Each provider (faster-whisper, ollama, searxng, embedding, artifacts, agno, minio) — status, failure count, circuit breaker open/closed, last checked
  - **Outbox**: unpublished count, pending/failed/in-progress/dead-letter counts, oldest unpublished age, degraded flag
  - **Jobs**: status counts (queued, running, succeeded, failed, dead_letter), dead-letter count
- **Refresh**: `<meta http-equiv="refresh" content="5">` — 5-second auto-refresh, no JS needed.
- **File**: `apps/api/core/admin.py`
- **Changes**: Add a custom admin view:
  ```python
  from django.urls import path
  from django.shortcuts import render
  from .status import build_status

  class MonitoringAdmin(admin.AdminSite):  # or just add view to existing
      def get_urls(self):
          urls = super().get_urls()
          custom = [path("monitoring/", self.admin_view(self.monitoring_view), name="monitoring")]
          return custom + urls

      def monitoring_view(self, request):
          data = build_status()
          return render(request, "admin/monitoring.html", {"data": data})
  ```
  Simpler: just add a view function and register URL in `core/urls.py` or `config/urls.py` under `admin/monitoring/`. Keep `AdminSite` unchanged.
- **Acceptance**: Browse to `/admin/monitoring/`, see all stats, auto-refreshes every 5s.

### 13. DRF monitoring endpoint (optional, nice-to-have)
- **File**: `apps/api/core/urls.py`
- **Changes**: Add `path("monitoring/", monitoring_view, name="monitoring")`.
- **File**: `apps/api/core/views.py`
- **Changes**: Add `monitoring_view` function that returns `build_status()` with auth required (IsAuthenticated or IsAdminUser).
- **Acceptance**: `GET /api/monitoring/` returns full status payload for authenticated users.

### 14. CI restore verification workflow
- **New file**: `.github/workflows/restore-verification.yml`
- **Contents**:
  - Trigger: scheduled (`cron: 0 */6 * * *`) or `workflow_dispatch`.
  - Steps: Checkout, setup Python, run a script that simulates a restore from latest backup artifact (use a pre-generated test dump committed to repo or generated during CI).
  - Alternative: Since CI can't access VPS MinIO, use a sample dump file in `tests/fixtures/` and verify `pg_restore` + row counts in CI.
  - Row-count assertions: `core_workspace >= 0`, `core_meeting >= 0`, etc. (schema existence check).
  - Use PostgreSQL service container (already in api-regression.yml pattern).
- **Acceptance**: Workflow runs on schedule, passes green.

### 15. Update VPS deployment docs
- **File**: `docs/operations/vps-backups.md`
- **Changes**: Add section for MinIO backup workflow, restore test command, monitoring dashboard URL.
- **File**: `docs/operations/minio-setup.md` (new) — step-by-step for VPS MinIO init, bucket creation, mc alias.

### 16. VPS deployment steps (manual, documented)
1. Pull latest code to `/opt/khanect/projects/command`.
2. Add MinIO env vars to `/opt/khanect/projects/command/.env`.
3. Run `docker compose -f infra/docker/compose.prod.yml up -d minio`.
4. Run `scripts/minio-init.sh` to create bucket.
5. Rebuild API/Worker: `docker compose -f infra/docker/compose.prod.yml up -d --build api worker`.
6. Run migrations: `docker compose -f infra/docker/compose.prod.yml exec api python manage.py migrate`.
7. Run `scripts/vps-backup-minio.sh` once manually to seed first backup.
8. Install systemd timer for cron schedule.
9. Verify `/admin/monitoring/` loads.

---

## Files to Modify

| File | Changes |
|------|---------|
| `infra/docker/compose.prod.yml` | Add minio service + minio_data volume |
| `.env.example` | Add MinIO/S3 env vars + `USE_S3_STORAGE` |
| `apps/api/pyproject.toml` | Add `django-storages[s3]`, `boto3` |
| `apps/api/config/settings.py` | Add S3/MinIO settings, storage backend switch |
| `apps/api/core/status.py` | Add `check_minio`, `check_disk_usage`, `check_redis_memory`, `check_db_connections`, `celery_queue_depths` |
| `apps/api/core/urls.py` | Add monitoring endpoint route |
| `apps/api/core/views.py` | Add monitoring DRF view |
| `apps/api/core/admin.py` | Add monitoring admin view + URL |
| `docs/operations/vps-backups.md` | Add MinIO backup + restore sections |

## New Files

| File | Purpose |
|------|---------|
| `apps/api/core/storage.py` | S3Boto3Storage subclasses per bucket prefix |
| `apps/api/core/templates/admin/monitoring.html` | Admin dashboard HTML template |
| `scripts/minio-init.sh` | One-time MinIO bucket + MC alias setup |
| `scripts/vps-backup-minio.sh` | Backup → MinIO upload + retention prune |
| `scripts/restore-test.sh` | Restore latest dump → temp DB → verify → report |
| `scripts/setup-backup-cron.sh` | Install systemd timer for 6-hour backups |
| `docs/operations/minio-setup.md` | VPS MinIO setup guide |
| `.github/workflows/restore-verification.yml` | CI restore smoke test |
| `tests/fixtures/sample-dump.sql` | Small SQL dump for CI restore verification |

## Dependencies

```
MinIO service (Task 1)
  └─► Env vars (Task 2)
       └─► django-storages dep (Task 3)
            └─► Storage backends (Task 4)
                 └─► S3 toggle (Task 5)

Bucket init (Task 6) — depends on MinIO service up

Backup script (Task 7) — depends on existing vps-backup.sh + MinIO service
  └─► Restore script (Task 8) — depends on backup in MinIO
       └─► CI restore test (Task 14) — depends on restore script pattern

Cron setup (Task 9) — depends on backup script
Retention policy (Task 10) — depends on backup-upload script

Status.py additions (Task 11) — independent, can parallel
  └─► Monitoring admin view (Task 12) — depends on status.py additions
       └─► DRF endpoint (Task 13) — optional, same data

Docs (Task 15) — last, documents everything
VPS deploy (Task 16) — final integration step
```

## Risks

1. **MinIO CPU/RAM contention**: Cap set at 512MB but MinIO idle uses ~200MB. With worker at 1GB, api at 1GB, and other services, total could push 8GB limit. Mitigation: lower api/web memory limits to offset MinIO 512MB. Monitor `docker stats` after deploy.

2. **mc client access pattern**: Using `docker run --rm minio/mc` each time is slow (~2-3s startup). Mitigation: create a `minio-client` service in Compose that stays running with `sleep infinity`, then `docker compose exec minio-client mc ...` for instant access. Or install `mc` binary on VPS host (15MB static binary).

3. **Disk space**: MinIO data volume + PostgreSQL data + backups in MinIO all share 62GB free. Backups may duplicate (dump on host + copy in MinIO). Mitigation: after MinIO upload verified, delete local dump older than 24h. Keep only latest 2 local for fast restore.

4. **django-storages migration**: Switching `DEFAULT_FILE_STORAGE` mid-project — existing `AudioChunk.storage_path` is a CharField (path string), not a FileField. Models don't use Django's `FileField` for uploads currently. Need to audit actual file I/O code paths. If audio/artifact files are managed manually (not via FileField), S3 storage is less impactful — just need to ensure upload/download code uses `boto3` client when `USE_S3_STORAGE=1`. **Risk**: Current code may use direct filesystem access (`open(path)`, `os.path.join(MEDIA_ROOT, ...)`) rather than Django storage API. Audit required before Task 4.

5. **Caddy/HTTPS**: MinIO console on `:9001` is localhost-only — safe. But if monitoring dashboard at `/admin/monitoring/` needs to be public, ensure Caddy still proxies it (it's under `/admin/*` which is already proxied). Django admin auth gate protects it. Verify Caddy config doesn't block `/admin/monitoring/`.

6. **Restore test on VPS**: Creating temp DB while production DB is running — safe with `createdb` (no impact). But `pg_restore` on large dump consumes CPU/disk I/O. Mitigation: run restore test at low-usage times. Cap restore test timeout at 5 minutes.

7. **Backup script lock contention**: 6-hour cron + existing daily cron may overlap. Existing `vps-backup.sh` uses flock. Ensure new `vps-backup-minio.sh` also uses flock on same lock file. Or consolidate: replace old script, don't add second.

8. **No FileField usage audit yet**: Need to verify if any code uses Django's `FileField`/`ImageField` or storage API before finalizing storage backend approach. If none exist, storage.py is future-proofing only, and MinIO integration can be limited to backup scripts using `mc` directly.

---

## Verification Checklist (per feature)

### MinIO
- [ ] `docker compose ps` shows minio healthy
- [ ] `curl http://127.0.0.1:9000/minio/health/live` returns 200
- [ ] `docker compose exec api python manage.py shell -c "from django.core.files.storage import default_storage; print(default_storage.__class__.__name__)"` shows S3Boto3Storage when `USE_S3_STORAGE=1`
- [ ] File upload through app lands in MinIO bucket (check with mc `mc ls local/khanect-prod/media/`)

### Backup/Restore
- [ ] `scripts/vps-backup-minio.sh` exits 0, uploads to MinIO
- [ ] `mc ls local/khanect-prod/backups/` shows `.dump`, `.sha256`, `.json` objects
- [ ] `scripts/restore-test.sh` exits 0 with JSON output `"status":"ok"`
- [ ] `systemctl list-timers` shows next backup run
- [ ] After 48h, `mc ls local/khanect-prod/backups/` shows correct count under retention

### Monitoring
- [ ] `/admin/monitoring/` loads with all sections populated
- [ ] `/api/status/` includes `minio`, `disk`, `redis_memory`, `db_connections`, `queue_depths`
- [ ] Auto-refresh works (page reloads every 5s)
- [ ] Dead-letter counts >0 when a job actually dead-letters (test by force-failing a job)
- [ ] Provider circuit state toggles correctly (force open by exceeding threshold in dev)

---

## Rollback Plan

1. **MinIO remove**: `docker compose -f infra/docker/compose.prod.yml stop minio && docker compose rm -f minio`. Volume `minio_data` can be deleted later. Set `USE_S3_STORAGE=0` in `.env`, restart api/worker.
2. **Backup revert**: Remove systemd timer (`systemctl disable --now khanect-meeting-ai-backup-minio.timer`). Old `vps-backup.sh` still works independently.
3. **Monitoring revert**: Revert `status.py` additions, remove monitoring template, remove URL route.
4. **Data safety**: MinIO data volume is separate. No production PostgreSQL data is deleted during any step. Backup scripts only read DB. Restore test only creates+destroys temp DB.
