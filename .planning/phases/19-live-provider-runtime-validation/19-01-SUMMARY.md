---
phase: 19-live-provider-runtime-validation
plan: 01
subsystem: operations
tags: [providers, ollama, searxng, cpu-only, beta]
requires:
  - phase: 18-production-operations-readiness
    provides: beta operations readiness and status/release-gate context
provides:
  - explicit beta provider runtime mode decision
  - provider mode operator documentation
  - provider mode env guidance
affects: [phase-19-provider-validation, beta-operations, provider-health]
tech-stack:
  added: []
  patterns: [honest-degraded provider mode, approval-gated provider startup]
key-files:
  created:
    - docs/operations/provider-runtime-mode.md
  modified:
    - .env.example
key-decisions:
  - "Beta starts in honest-degraded mode: faster-whisper CPU path only; Ollama/SearXNG not started by default."
  - "No VPS/provider service mutation, public exposure, DNS, proxy, firewall, TLS, or public binding change was executed."
patterns-established:
  - "Provider mode flags document operator intent while defaults stay CPU-safe."
requirements-completed:
  - PRODPROV-01
duration: 15min
completed: 2026-05-16
---

# Phase 19-01: Provider Runtime Mode Summary

**Beta provider mode documented as honest-degraded, with Ollama/SearXNG disabled unless later approved and validated.**

## Performance

- **Duration:** 15 min
- **Started:** 2026-05-16T17:36:21Z
- **Completed:** 2026-05-16T17:51:00Z
- **Tasks:** 4/4
- **Files modified:** 3

## Accomplishments

- Audited provider defaults: faster-whisper CPU INT8 defaults, Ollama URL/model, SearXNG URL/results, provider degraded return paths, and Compose absence of Ollama/SearXNG services.
- Added `.env.example` provider mode guidance with `BETA_PROVIDER_MODE=honest-degraded`, `OLLAMA_ENABLED=0`, and `SEARXNG_ENABLED=0`.
- Created runtime mode runbook with CPU-only assumptions, mode choices, approval gate, rollback/degraded behavior, and no-public-exposure rule.

## Task Commits

No commits made per instruction.

## Files Created/Modified

- `docs/operations/provider-runtime-mode.md` - documents beta provider runtime mode, alternatives, approval gate, rollback, and CPU-only constraints.
- `.env.example` - adds explicit provider mode and disabled-provider flags with safe defaults.
- `.planning/phases/19-live-provider-runtime-validation/19-01-SUMMARY.md` - records execution outcome and verification.

## Decisions Made

- Selected `honest-degraded` for beta default because production Compose does not start Ollama/SearXNG and VPS is CPU-only.
- Left `infra/docker/compose.prod.yml` unchanged because no provider service start/config was approved or needed for safe default.
- Left `apps/api/config/settings.py` unchanged because current provider clients already degrade honestly when services are absent and runtime flags are documentation/config intent only.

## Deviations from Plan

None - plan executed within allowed file scope. Compose/settings changes were not needed.

## Issues Encountered

- `uv run python manage.py check` created `apps/api/uv.lock`; removed generated file because plan allowed no lockfile change.

## Verification

- `grep -q "OLLAMA_BASE_URL" .env.example && grep -q "SEARXNG_BASE_URL" .env.example`
- `grep -q "BETA_PROVIDER_MODE" .env.example`
- `test -f docs/operations/provider-runtime-mode.md && grep -q "CPU-only" docs/operations/provider-runtime-mode.md && grep -q "approval" docs/operations/provider-runtime-mode.md`
- `cd apps/api && uv run python manage.py check` → `System check identified no issues (0 silenced).`

## Blockers / Risks

- No blockers.
- Provider enable flags are operator documentation/intent only; they do not start/stop services. Later plan must implement or validate any runtime gate if product needs flag-enforced disabling.
- Ollama/SearXNG remain unmeasured on target VPS until later Phase 19 plans.
