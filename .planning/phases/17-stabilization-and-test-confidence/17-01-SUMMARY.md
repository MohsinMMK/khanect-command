---
phase: 17-stabilization-and-test-confidence
plan: 01
status: complete
completed: 2026-05-16
requirements:
  - STAB-01
---

# Plan 17-01 Summary: Pin frontend dependencies

## One-liner
Pinned frontend dependency versions, regenerated npm lockfile, documented verification, and passed frontend build + existing reducer smoke.

## Completed

- Replaced `latest` dependency specs in `apps/web/package.json` with concrete versions from `apps/web/package-lock.json`.
- Ran `npm install` in `apps/web` to update lockfile root specs.
- Added `docs/operations/frontend-dependency-pin.md` with pin rationale and verification commands.

## Verification

```bash
cd apps/web
npm install
npm run build
npm run test:phase12
```

Result: passed.

## Notes

- No public exposure or VPS mutations.
- Later Plan 17-02 added test tooling after this baseline.
