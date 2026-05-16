---
phase: 18-production-operations-readiness
plan: 04
status: implemented
requirements:
  - OPS12-04
---

# 18-04 Summary

## Implemented

- Extended `/api/status/` with `readiness` section for database, Redis, worker, providers, jobs, outbox, media retention, and backup/restore runbook.
- Kept `/api/health/` unchanged and lightweight.
- Added focused beta readiness status tests.
- Updated `scripts/release-gate-smoke.py` to include readiness JSON and named `beta_readiness` summary detail while preserving CLI args and existing checks.
- Added beta operations readiness go/no-go doc with commands, evidence bundle, disk budget, and public exposure approval boundary.

## Validation

- PASS: `python -m py_compile scripts/release-gate-smoke.py`
- PASS: `cd apps/api && uv run python -m compileall core config`
- PASS: `cd apps/api && uv run python manage.py check`
- PASS: grep checks for readiness, go/no-go, and approval-gated doc wording.
- BLOCKED: `cd apps/api && uv run --extra dev pytest core/tests/test_beta_readiness_status.py core/tests/test_outbox_dispatcher.py core/tests/test_media_retention.py` could not create test DB because local DB host `db` is not resolvable.

Exact blocker:

```text
django.db.utils.OperationalError: failed to resolve host 'db': [Errno 11001] getaddrinfo failed
```

## Notes

- `backup_restore_runbook.status` is intentionally `unknown`; app status has no persisted restore execution evidence.
- Release gate still has `backup_restore` PASS/FAIL for restore proof; readiness summary surfaces unknown/degraded fields for operator decision.
- No VPS, DNS, proxy, firewall, TLS, or public exposure commands run.
