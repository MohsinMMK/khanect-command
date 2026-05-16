---
phase: 17-stabilization-and-test-confidence
plan: 03
status: complete
completed: 2026-05-16
requirements:
  - STAB-03
---

# Plan 17-03 Summary: Backend regression gate

## One-liner
Added backend critical coverage inventory guard and regression suite docs; local full pytest blocked by missing local DB host, not app regression.

## Completed

- Added `apps/api/core/tests/test_phase17_regression_gate.py` to guard critical v1.1 test coverage inventory.
- Added `docs/operations/backend-regression-suite.md` mapping reliability-critical flows to pytest files.
- Verified dev dependency path via `uv run --extra dev pytest core/tests`.

## Verification

```bash
cd apps/api
uv run --extra dev pytest core/tests
```

Result: collected 88 tests; `test_phase17_regression_gate.py` passed. DB-backed tests errored locally because `POSTGRES_HOST=db` could not resolve outside Compose:

```text
psycopg.OperationalError: failed to resolve host 'db': [Errno 11001] getaddrinfo failed
```

## Notes

- This is environment readiness blocker for local full backend suite, not a code failure.
- Docs now call out this exact failure and require Compose/VPS environment before treating as application regression.
