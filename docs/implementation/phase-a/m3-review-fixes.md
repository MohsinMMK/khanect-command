# M3 Monitoring — Reviewer Fixes Applied

**Date:** 2026-05-24
**Fixes applied:** 3 of 3

---

## Fix B1: Test expects old readiness keys (BLOCKER)
**File:** `apps/api/core/tests/test_beta_readiness_status.py:32`
**Change:** Added `"infra"` to expected readiness key set.
**Before:** `{"database", "redis", "worker", "providers", "jobs", "outbox", "media_retention", "backup_restore_runbook"}`
**After:** `{"database", "redis", "worker", "providers", "jobs", "outbox", "infra", "media_retention", "backup_restore_runbook"}`
**Reason:** `build_readiness()` now returns `"infra"` key with MinIO/disk/Redis mem/DB conns/queue depths. Test was missing it.

---

## Fix B2: Test expects backup runbook "unknown" (BLOCKER)
**File:** `apps/api/core/tests/test_beta_readiness_status.py:80-85`
**Change:** Renamed test + updated assertions for new backup runbook state.
**Before:**
```python
def test_backup_runbook_is_unknown_without_execution_evidence(self, _redis, _worker):
    ...
    self.assertEqual(backup["status"], "unknown")
    self.assertIn("no automated restore execution evidence", backup["reason"])
```
**After:**
```python
def test_backup_runbook_is_ok_with_minio_pipeline(self, _redis, _worker):
    ...
    self.assertEqual(backup["status"], "ok")
    self.assertIn("6-hour MinIO backup pipeline", backup["reason"])
```
**Reason:** M2 deployed automated MinIO backup pipeline on VPS with restore verification. Runbook status changed from "unknown" to "ok" with new reason text reflecting active systemd timer + restore test pass.

---

## Fix W4: MinIO in EXPECTED_PROVIDERS duplicates dashboard entry (WARNING)
**File:** `apps/api/core/status.py:19`
**Change:** Removed `"minio"` from EXPECTED_PROVIDERS list.
**Before:** `EXPECTED_PROVIDERS = ["faster-whisper", "ollama", "searxng", "embedding", "artifacts", "agno", "minio"]`
**After:** `EXPECTED_PROVIDERS = ["faster-whisper", "ollama", "searxng", "embedding", "artifacts", "agno"]`
**Reason:** MinIO is infrastructure, not an AI provider. Having it in EXPECTED_PROVIDERS caused `provider_statuses()` to always return "unknown" for minio (no `ProviderHealth` row exists). Dashboard showed MinIO twice: "unknown" in Providers card + actual status in Infrastructure card. `check_minio()` is sole MinIO status source.

---

## Validation

| Check | Result |
|-------|--------|
| `python3 -m py_compile apps/api/core/status.py` | ✅ OK |
| `python3 -c "import ast; ast.parse(open('...test_beta_readiness_status.py').read())"` | ✅ OK |
| `grep minio` in status.py — NOT in EXPECTED_PROVIDERS | ✅ Only `check_minio()` + infra dict + runbook reason |
| `grep -c EXPECTED_PROVIDERS` count `minio` | ✅ 0 |
| B1: `"infra"` in expected keys | ✅ Present |
| B2: Old test name absent, new name present | ✅ `test_backup_runbook_is_ok_with_minio_pipeline` |
| B2: New assertion checks `"ok"` + `"6-hour MinIO backup pipeline"` | ✅ |
| Import count unchanged in test file | ✅ No new imports added |

## Test Run

Tests require Django + PostgreSQL (not available locally). Verified syntax clean. Full test run deferred to CI/VPS.

## Files Changed
- `apps/api/core/status.py` — 1 line (W4)
- `apps/api/core/tests/test_beta_readiness_status.py` — 5 lines (B1 + B2)

## Known Follow-ups (not applied here)
- W3: New check functions unmocked in tests — adds ~8s per test (deferred)
- W5: Caddy /admin/* exposes Django admin publicly (deferred, needs user decision)
- N6: No tests for new check functions (deferred)
- N7: system_status AllowAny exposes infra data if Caddy rule removed (deferred)
