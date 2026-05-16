---
phase: 17-stabilization-and-test-confidence
plan: 04
status: complete
completed: 2026-05-16
requirements:
  - STAB-04
---

# Plan 17-04 Summary: Improve release gate output and docs

## One-liner
Expanded local check script, added named release-gate summary output, and documented beta gate procedure.

## Completed

- Rewrote `scripts/check-local.sh` with named steps for compose config, backend regression tests, and frontend install/test/build.
- Updated `scripts/release-gate-smoke.py` to collect named check statuses and print `Release gate summary`.
- Added `docs/operations/beta-release-gate.md` with local and deployed smoke commands, evidence to save, and public exposure approval warning.

## Verification

```bash
sh -n scripts/check-local.sh
python -m py_compile scripts/release-gate-smoke.py
cd apps/web && npm run test && npm run test:phase12 && npm run build
```

Result: passed. Frontend tests: 4 files, 17 tests.

## Notes

- Did not run Docker/VPS smoke in this plan.
- Public exposure remains approval-gated.
