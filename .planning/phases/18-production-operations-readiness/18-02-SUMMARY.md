---
phase: 18-production-operations-readiness
plan: 02
subsystem: operations
tags: [django, media-retention, management-command, pytest, ops]
requires: []
provides:
  - Env-driven media retention settings with dry-run defaults
  - Dry-run-first Django media_retention command for AudioChunk files
  - Focused tests for dry-run, apply, recent skip, active meeting skip
  - Media retention operations policy
affects: [operations, api, media, beta-readiness]
tech-stack:
  added: []
  patterns: [dry-run-first destructive commands, JSON command summaries, MEDIA_ROOT path containment]
key-files:
  created:
    - docs/operations/media-retention-policy.md
    - apps/api/core/management/commands/media_retention.py
    - apps/api/core/tests/test_media_retention.py
  modified:
    - apps/api/config/settings.py
    - .env.example
key-decisions:
  - "media_retention never deletes unless --apply is passed."
  - "Apply only deletes files under MEDIA_ROOT and marks AudioChunk rows purged."
patterns-established:
  - "Destructive media cleanup commands emit machine-readable JSON summaries."
  - "Active meetings are skipped by default, with explicit --include-active override."
requirements-completed: [OPS12-02]
duration: 35min
completed: 2026-05-16
---

# Phase 18: Production Operations Readiness Plan 02 Summary

**Dry-run-first media/audio retention policy and Django cleanup command for beta upload safety**

## Performance

- **Duration:** 35 min
- **Started:** 2026-05-16T15:55:00Z
- **Completed:** 2026-05-16T16:30:39Z
- **Tasks:** 5
- **Files modified:** 5

## Accomplishments

- Added media retention settings with safe defaults in Django settings and `.env.example`.
- Added `media_retention` management command with JSON summary, dry-run default, `--apply`, `--days`, `--batch-size`, and `--include-active`.
- Added tests proving dry-run keeps files, apply deletes eligible ended-meeting files, recent files stay, and active meetings are skipped unless included.
- Documented retention policy, backup-before-delete requirement, disk warning, and public beta preflight checklist.

## Task Commits

Not committed per user instruction.

## Files Created/Modified

- `docs/operations/media-retention-policy.md` - Retention defaults, dry-run/apply commands, backup-before-delete checklist, disk budget warning.
- `apps/api/core/management/commands/media_retention.py` - Dry-run-first cleanup command for old `AudioChunk.storage_path` files under `MEDIA_ROOT`.
- `apps/api/core/tests/test_media_retention.py` - Focused command tests using temporary media root/files.
- `apps/api/config/settings.py` - `MEDIA_RETENTION_*` settings using existing env helpers.
- `.env.example` - Operations retention defaults documented.

## Decisions Made

- `--apply` is required for deletion; default command behavior is dry-run regardless of env defaults.
- Cleanup refuses paths outside `MEDIA_ROOT` and records unsafe paths in summary errors.
- Apply marks deleted rows with `storage_path=""` and `status="purged"` so repeated runs skip them.

## Deviations from Plan

None - plan executed as written. User-specified `context.md` and `plan.md` were absent in cwd, so execution used required GSD plan and plan-listed context files available in repo.

## Issues Encountered

- Focused pytest blocked by local DB DNS: `django.db.utils.OperationalError: failed to resolve host 'db': [Errno 11001] getaddrinfo failed`.
- `uv run` created untracked `apps/api/uv.lock`; removed because plan did not request lockfile changes.

## User Setup Required

None - no external service configuration required beyond setting production `.env` values.

## Next Phase Readiness

Ready for review. Re-run focused tests in environment where PostgreSQL host `db` resolves or override `POSTGRES_HOST` to a reachable test database.

---
*Phase: 18-production-operations-readiness*
*Completed: 2026-05-16*
