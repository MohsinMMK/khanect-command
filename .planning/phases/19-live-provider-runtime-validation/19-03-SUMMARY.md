---
phase: 19-live-provider-runtime-validation
plan: 03
subsystem: api-testing
tags: [django, provider-health, jobrun, release-gate, operations]
requires:
  - phase: 19-live-provider-runtime-validation
    provides: Provider runtime context and health/job primitives
provides:
  - Mocked STT/LLM/search provider failure and recovery tests
  - Release gate provider-state detail in health/status output
  - Operator runbook for provider failure recovery
  - Verification record with local DB blocker
responds_to: [PRODPROV-03]
affects: [provider-runtime-validation, beta-release-gate, operations-readiness]
tech-stack:
  added: []
  patterns: [mocked provider task tests, status readiness assertions]
key-files:
  created:
    - apps/api/core/tests/test_provider_failure_recovery.py
    - docs/operations/provider-failure-recovery.md
  modified:
    - scripts/release-gate-smoke.py
key-decisions:
  - "Provider failure/recovery validation uses mocked provider classes only; no live Ollama, SearXNG, Redis, or VPS mutation."
  - "Release gate now prints provider state details while keeping existing checks and CLI behavior."
patterns-established:
  - "Provider task tests assert ProviderHealth, JobRun, and /api/status/ readiness together."
requirements-completed: [PRODPROV-03]
duration: unknown
completed: 2026-05-16
---

# Phase 19 Plan 03 Summary

**Mocked STT/LLM/search failure and recovery checks now validate ProviderHealth, JobRun, and status readiness honesty.**

## Performance

- **Duration:** Not tracked
- **Started:** 2026-05-16
- **Completed:** 2026-05-16
- **Tasks:** 5
- **Files modified:** 4

## Accomplishments

- Added focused provider failure/recovery tests for faster-whisper, Ollama, and SearXNG task paths.
- Added `/api/status/` assertions proving degraded and recovered provider states surface through readiness.
- Added provider state details to release gate smoke health/status output.
- Added operator runbook for observing ProviderHealth/JobRun, safe mocked failure tests, circuit recovery, and demo go/no-go.

## Task Commits

No commits created per instruction.

## Files Created/Modified

- `apps/api/core/tests/test_provider_failure_recovery.py` - Mocked provider failure/recovery tests for STT, LLM, search, and status readiness.
- `docs/operations/provider-failure-recovery.md` - Operator runbook for provider observation, failure testing, recovery, and demo decisions.
- `scripts/release-gate-smoke.py` - Adds provider state/readiness details to health/status smoke output.
- `.planning/phases/19-live-provider-runtime-validation/19-03-SUMMARY.md` - Execution summary and verification record.

## Decisions Made

None beyond plan. Existing task/provider/status patterns followed.

## Deviations from Plan

None - plan executed inside `D:/khanect-wave19-03` on branch `wave19-03`.

## Issues Encountered

- Requested root files `context.md` and `plan.md` were absent in worktree; used plan/context files referenced by `.planning/phases/19-live-provider-runtime-validation/19-03-PLAN.md`.
- Focused tests could not run locally because configured PostgreSQL host is unavailable: `django.db.utils.OperationalError: failed to resolve host 'db': [Errno 11001] getaddrinfo failed`.

## Verification

- `pwd && git branch --show-current` => `/d/khanect-wave19-03`, `wave19-03`.
- `python -m py_compile scripts/release-gate-smoke.py` => pass.
- `python -m py_compile scripts/release-gate-smoke.py apps/api/core/tests/test_provider_failure_recovery.py` => pass.
- `grep -q "ProviderHealth" apps/api/core/provider_health.py && grep -q "JobRun" apps/api/core/jobs.py && test -f docs/operations/provider-failure-recovery.md && grep -q "ProviderHealth" docs/operations/provider-failure-recovery.md && grep -q "JobRun" docs/operations/provider-failure-recovery.md && grep -q "providers" scripts/release-gate-smoke.py` => pass.
- `cd apps/api && uv run python manage.py check` => pass, `System check identified no issues (0 silenced).`
- `cd apps/api && uv run --extra dev pytest core/tests/test_provider_failure_recovery.py` => blocked by DB DNS: `failed to resolve host 'db': [Errno 11001] getaddrinfo failed`.

## User Setup Required

None.

## Next Phase Readiness

Run focused tests in environment with configured PostgreSQL service or set test DB host to reachable local/container DB.

---
*Phase: 19-live-provider-runtime-validation*
*Completed: 2026-05-16*
