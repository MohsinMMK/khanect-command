# M3 Monitoring Implementation Review

## Blocker

### 1. `test_status_includes_beta_readiness_keys` — missing `"infra"` key
**File:** `apps/api/core/tests/test_beta_readiness_status.py`, line 32
```python
self.assertEqual(
    set(readiness.keys()),
    {"database", "redis", "worker", "providers", "jobs", "outbox", "media_retention", "backup_restore_runbook"},
)
```
`build_readiness()` now returns an `"infra"` key. Test expects 8 keys, code returns 9. **Test will fail.**

### 2. `test_backup_runbook_is_unknown_without_execution_evidence` — status changed to `"ok"`
**File:** `apps/api/core/tests/test_beta_readiness_status.py`, lines 82-84
```python
backup = response.json()["readiness"]["backup_restore_runbook"]
self.assertEqual(backup["status"], "unknown")
self.assertIn("no automated restore execution evidence", backup["reason"])
```
`build_readiness()` in `status.py` line 326 hardcodes `"status": "ok"` with a different reason string (`"6-hour MinIO backup pipeline active..."`). **Test will fail.**

## Warning

### 3. New check functions unmocked in tests — latency + flakiness
**File:** `apps/api/core/status.py` — `check_minio`, `check_redis_memory`, `celery_queue_depths`
- `check_minio()` → HTTP call to `minio:9000` with 5s timeout → network timeout in test env
- `check_redis_memory()` → Redis connect with 1s timeout → connection refused
- `celery_queue_depths()` → Celery inspect with 2s timeout → broker unreachable
- `check_db_connections()` → `pg_stat_activity` query → works but unnecessary in most tests

Tests `test_status_includes_beta_readiness_keys`, `test_outbox_degraded_affects_readiness`, `test_media_retention_config_appears`, `test_backup_runbook_is_unknown_without_execution_evidence`, `test_dead_letter_job_degrades_job_readiness` all call `build_status()` → `check_minio()` etc. run unmocked. Each test adds ~8s latency. Fix: `@patch("core.status.check_minio")`, `@patch("core.status.check_redis_memory")`, `@patch("core.status.check_db_connections")`, `@patch("core.status.celery_queue_depths")`.

### 4. MinIO listed in `EXPECTED_PROVIDERS` — duplicate UX
**File:** `apps/api/core/status.py`, line 19
```python
EXPECTED_PROVIDERS = ["faster-whisper", "ollama", "searxng", "embedding", "artifacts", "agno", "minio"]
```
MinIO is not an AI provider — it's infrastructure. `provider_statuses()` queries `ProviderHealth` for `minio`, which doesn't exist → always shows `"unknown"`. Meanwhile `infra.minio` from `check_minio()` shows the real status. Result: MinIO appears twice in monitoring dashboard — once as "unknown" (Providers card), once as "ok/degraded/down" (Infrastructure card). Confusing. Fix: remove `"minio"` from `EXPECTED_PROVIDERS`; trust `infra.minio` only.

### 5. Caddy `/admin/*` exposes Django admin login publicly
**File:** `/etc/caddy/Caddyfile` on VPS
```
handle /admin/* {
    reverse_proxy 127.0.0.1:8000
}
```
Before this rule, Django admin was internal-only (only accessible via `localhost:8000/admin/`). Now publicly reachable (behind Django auth, but login page exposed). Increases attack surface: brute force, CVE scanning. Recommend IP-restrict or rate-limit `/admin/*` in Caddy.

## Note

### 6. No tests for new check functions
`check_minio`, `check_disk_usage`, `check_redis_memory`, `check_db_connections`, `celery_queue_depths` have zero test coverage. Functions are simple but should validate:
- Success path returns expected keys
- Failure path returns `status: "down"/"unknown"` with `error` key
- Timeout handling

### 7. `system_status` view exposes expanded infra data (AllowAny, Caddy-blocked)
**File:** `apps/api/core/views.py`, `system_status` → calls `build_status()` which now includes infra details. View is `AllowAny`, gated only by Caddy 403 rule (`/api/status*`). If Caddy rule is ever removed accidentally, infra metrics leak publicly. Not a regression (view was already AllowAny), but hardening opportunity: add `IsAdminUser` or `IsAuthenticated` to `system_status`.

## Correct

### Items verified with evidence

1. **check_minio endpoint correct**: `http://minio:9000/minio/health/live` — service name `minio` matches docker-compose (`infra/docker/compose.prod.yml:115`), port 9000, health path `/minio/health/live` matches MinIO healthcheck at line 129. ✓

2. **check_disk_usage handles missing MEDIA_ROOT**: Line 152 — `str(settings.MEDIA_ROOT) if settings.MEDIA_ROOT else "/tmp"`. Fallback present. `settings.MEDIA_ROOT` always truthy (default `BASE_DIR / "media"` in `config/settings.py:216`), but defensive coding is correct. ✓

3. **No missing imports**: All imports verified.
   - `check_minio`: `urllib.request.Request`, `urllib.request.urlopen` (stdlib, inline) ✓
   - `check_disk_usage`: `shutil` (stdlib, inline) ✓
   - `check_redis_memory`: `redis.Redis` (inline) ✓
   - `check_db_connections`: `connection` (top-level), `Count` (top-level) ✓
   - `celery_queue_depths`: `celery_app`, `JobRun`, `Count`, `CORE_QUEUES` (all top-level) ✓

4. **Template `data.infra.*` references correct**: All keys match `build_status()` return shape:
   - `data.infra.minio.status`/`.latency_ms` ← `check_minio()` ✓
   - `data.infra.disk.status`/`.used_percent`/`.free_gb` ← `check_disk_usage()` ✓
   - `data.infra.redis_memory.used_memory_human`/`.used_memory_peak_human`/`.maxmemory_human`/`.mem_fragmentation_ratio` ← `check_redis_memory()` ✓
   - `data.infra.db_connections.active_connections` ← `check_db_connections()` ✓
   - `data.infra.queue_depths.queues` (iterated with `.items`) ← `celery_queue_depths()` ✓

5. **API monitoring auth**: `monitoring_api` uses `@permission_classes([IsAdminUser])` → returns 403 for unauthenticated/non-admin. Verified on VPS per task description. ✓

6. **Admin monitoring auth**: `monitoring_view` uses `@staff_member_required` → returns 302 redirect to login for unauthenticated. Verified on VPS. ✓

7. **Caddy admin/* rule ordering safe**: `handle` directives ordered correctly — `@status` (403) before `/api/*` before `/admin/*`. No collision. Django handles all `/admin/*` paths; `admin/monitoring/` mapped explicitly, everything else flows to Django admin. ✓

8. **`build_status()` infra key present in output**: `infra` dict populated with all 5 checks in `build_status()` line 291-296, passed to `build_readiness()` and `overall_status()`. Verified on VPS: all 5 checks operational. ✓

9. **overall_status accounts for infra**: Checks `infra.minio.status == "down"` → degraded, `infra.disk.status == "critical"` → degraded. Correct. ✓

10. **Template resolves via APP_DIRS**: Template at `apps/api/core/templates/admin/monitoring.html`, Django `APP_DIRS: True` in settings → resolves correctly. ✓
