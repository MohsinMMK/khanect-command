---
phase: 21-public-exposure-approval-path
plan: 02
subsystem: api-security
tags: [django, drf, throttling, auth, rate-limit]
requires: []
provides:
  - App-level DRF anonymous and authenticated API throttles
  - Separate public auth/login throttle scope
  - Abuse control env documentation and operations guide
affects: [public-exposure, production-security, auth]
tech-stack:
  added: []
  patterns: [DRF built-in throttles, env-configured rates, locmem throttle tests]
key-files:
  created:
    - apps/api/core/tests/test_rate_limit_abuse_controls.py
    - docs/operations/rate-limit-abuse-controls.md
  modified:
    - .env.example
    - apps/api/config/settings.py
    - apps/api/core/views.py
key-decisions:
  - "Used DRF throttles instead of custom middleware to keep controls small and framework-standard."
  - "Kept local-dev defaults usable while documenting proxy-level limits as required for public exposure."
patterns-established:
  - "Rate limits are configured from env and wired through REST_FRAMEWORK DEFAULT_THROTTLE_RATES."
  - "Login endpoint uses a dedicated auth throttle scope via AuthBurstRateThrottle."
requirements-completed: [PUB12-03]
duration: 35min
completed: 2026-05-16
---

# Phase 21: Public Exposure Approval Path Plan 02 Summary

**DRF app throttles now protect anonymous, authenticated, and login/auth traffic before public exposure.**

## Performance

- **Duration:** ~35 min
- **Started:** 2026-05-16T18:00:00Z
- **Completed:** 2026-05-16T18:35:00Z
- **Tasks:** 5
- **Files modified:** 5

## Accomplishments

- Added env-backed DRF anonymous/user throttle rates in `REST_FRAMEWORK`.
- Added dedicated `AuthBurstRateThrottle` for `/api/auth/login/` using `PUBLIC_AUTH_THROTTLE_RATE`.
- Added tests proving throttle config exists and endpoints can return `429` without external services.
- Documented app controls, required proxy controls, monitoring, and no-go exposure policy.
- Added `.env.example` abuse-control defaults and warning that proxy-level rate limits remain required.

## Files Created/Modified

- `apps/api/config/settings.py` - Adds throttle env defaults and DRF throttle classes/rates.
- `apps/api/core/views.py` - Adds login-specific auth throttle.
- `apps/api/core/tests/test_rate_limit_abuse_controls.py` - Adds focused throttle tests using locmem cache.
- `docs/operations/rate-limit-abuse-controls.md` - Documents controls, 429 behavior, monitoring, and public no-go if disabled.
- `.env.example` - Documents throttle env values and proxy-rate-limit requirement.

## Decisions Made

- DRF throttles chosen over custom middleware because plan preferred built-in DRF controls.
- Login/auth abuse uses separate `auth` scope so production can tighten login without breaking normal API use.
- Tests use `SimpleTestCase`, locmem cache, and mocked authentication to avoid DB/external-service dependency.

## Deviations from Plan

None - plan allowed DRF throttles and no middleware was needed.

## Issues Encountered

- Initial focused test run with `TestCase` attempted PostgreSQL test DB creation and failed because host `db` cannot resolve locally.
- Reworked tests to avoid DB access; focused tests now pass locally.

## Validation

- `grep -q "DEFAULT_THROTTLE" apps/api/config/settings.py` passed.
- `grep -q "THROTTLE" .env.example && grep -qi "rate" .env.example` passed.
- `test -f docs/operations/rate-limit-abuse-controls.md && grep -q "429" docs/operations/rate-limit-abuse-controls.md` passed.
- `cd apps/api && uv run --extra dev pytest core/tests/test_rate_limit_abuse_controls.py -q` passed: `3 passed, 9 warnings`.
- `cd apps/api && uv run python manage.py check` passed: `System check identified no issues (0 silenced).`

## User Setup Required

None. For production/public beta, set env rates deliberately and add proxy-level rate limits before exposure.

## Next Phase Readiness

PUB12-03 app-level abuse controls are in place. Public exposure remains blocked until approval packet and proxy/TLS/DNS/firewall checklist are explicitly approved and executed.

---
*Phase: 21-public-exposure-approval-path*
*Completed: 2026-05-16*
