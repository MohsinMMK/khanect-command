# Phase 17: Stabilization and Test Confidence - Context

**Gathered:** 2026-05-16  
**Status:** Ready for planning  
**Source:** Roadmap + codebase map

<domain>
## Phase Boundary

Phase 17 makes v1.2 execution safe by stabilizing dependency reproducibility, adding frontend automated coverage, confirming backend regression health, and improving release gate clarity.

This phase must not change public exposure posture. No DNS, proxy, firewall, TLS, or Compose public binding changes.

## Requirements

- **STAB-01**: Frontend dependencies are pinned to concrete versions and build reproducibility is verified.
- **STAB-02**: Frontend reducer/component/browser tests cover auth, workspace, meeting dashboard, command UX, and reconnect behavior.
- **STAB-03**: Backend regression tests cover all critical v1.1 flows after dependency/config changes.
- **STAB-04**: Release gate produces clear pass/fail output for local and VPS smoke checks.

## Phase Success Criteria

1. `apps/web/package.json` no longer uses `latest`; lockfile/build remain clean.
2. Frontend tests cover auth/workspace/meeting/command/reconnect flows at reducer/component/browser-smoke level.
3. Backend pytest suite and release gate run with clear local/VPS pass-fail evidence.
</domain>

<decisions>
## Implementation Decisions

### Dependency stabilization
- Pin versions from currently installed/locked package versions; do not casually upgrade major versions.
- Keep npm lockfile committed.
- Verify with `npm install`, `npm run build`, and existing frontend smoke test.

### Frontend test approach
- Add Vitest + React Testing Library + jsdom for component/state tests.
- Add a lightweight browser-compatible smoke where feasible; avoid adding heavy public-service dependencies.
- Keep tests focused on existing UI contracts: auth/session, workspace create/switch, meeting dashboard snapshot load, command submit/status, websocket reconnect callback behavior.

### Backend regression approach
- Run existing Django pytest suite after dependency/config changes.
- Add missing regression checks only if current tests miss Phase 17 risk areas.
- Preserve CPU-only/no-live-provider assumptions unless explicitly testing graceful degradation.

### Release gate approach
- Keep `scripts/release-gate-smoke.py` as release gate entry point.
- Improve output structure with named checks and explicit pass/fail summary.
- Improve `scripts/check-local.sh` so it runs compose config, backend tests, frontend build/test commands when dependencies are present.

### Safety
- No destructive VPS commands.
- No public exposure mutations.
- If VPS validation is requested, use safe read-only or existing approved smoke commands only.
</decisions>

<references>
## Canonical References

- `.planning/PROJECT.md`
- `.planning/ROADMAP.md`
- `.planning/REQUIREMENTS.md`
- `.planning/STATE.md`
- `.planning/codebase/STACK.md`
- `.planning/codebase/TESTING.md`
- `.planning/codebase/CONCERNS.md`
- `.planning/codebase/STRUCTURE.md`

## Key Source Files

- `apps/web/package.json`
- `apps/web/package-lock.json`
- `apps/web/src/api.ts`
- `apps/web/src/main.tsx`
- `apps/web/src/meetingReducer.ts`
- `apps/web/src/meetingSocket.ts`
- `apps/web/src/components/MeetingDashboard.tsx`
- `apps/web/src/components/CommandPanel.tsx`
- `apps/web/src/phase12-smoke.test.ts`
- `apps/api/pyproject.toml`
- `apps/api/core/tests/`
- `scripts/check-local.sh`
- `scripts/release-gate-smoke.py`
</references>
