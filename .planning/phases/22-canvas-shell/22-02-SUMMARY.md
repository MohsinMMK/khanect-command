---
phase: 22-canvas-shell
plan: 02
subsystem: ui
tags: [react, canvas, navigation, excalidraw, vitest]

# Dependency graph
requires:
  - phase: 22-canvas-shell plan 01
    provides: Excalidraw dependency and CanvasEngineHost adapter
provides:
  - Global authenticated Canvas app tab and hash route at #/canvas
  - Standalone Khanect Canvas full-screen workspace shell
  - Blank-canvas first-open state with minimal toolbar and right inspector placeholder
  - Focused React Testing Library coverage for canvas workspace shell
affects:
  - 22-03 canvas shell polish
  - 23-scene-persistence
  - 24-core-drawing-tools

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Standalone canvas route renders outside main sidebar app chrome
    - Canvas workspace owns Khanect product chrome while CanvasEngineHost owns Excalidraw engine

key-files:
  created:
    - apps/web/src/canvas/KhanectCanvasWorkspace.tsx
    - apps/web/src/canvas/KhanectCanvasWorkspace.test.tsx
  modified:
    - apps/web/src/main.tsx
    - apps/web/src/canvas/index.ts
    - .planning/STATE.md

key-decisions:
  - Canvas uses existing hash tab model as #/canvas instead of adding router dependency.
  - Canvas route renders full-screen outside SidebarInset to preserve workspace focus.
  - Back button returns to last non-canvas app tab so existing app state remains in React state.

patterns-established:
  - KhanectCanvasWorkspace accepts onBack and onOpenMeetings callbacks and does not require meetingId.
  - Right inspector placeholder names future Scene, Source, and AI slots without wiring persistence.

requirements-completed: [CANV-01, CANV-02]

# Metrics
duration: ~17min
completed: 2026-05-18
---

# Phase 22 Plan 02: Global Canvas Workspace Summary

**Standalone Khanect Canvas workspace is reachable from authenticated global navigation via `#/canvas`, with blank first-open shell, toolbar, inspector placeholder, and build-tested React coverage.**

## Performance

- **Duration:** ~17 min
- **Started:** 2026-05-18T12:19:44Z
- **Completed:** 2026-05-18T12:36:23Z
- **Tasks:** 4
- **Files modified:** 6

## Accomplishments

- Added `KhanectCanvasWorkspace` full-screen shell with Khanect header, blank canvas prompt, minimal toolbar, desktop-first mobile warning, and right inspector placeholder.
- Added Canvas as first-class authenticated nav item, command palette action, and hash tab route independent of selected meeting.
- Preserved app state on canvas exit through last non-canvas tab tracking.
- Added focused jsdom tests with mocked engine host and verified build.

## Task Commits

1. **Task 1: Create canvas workspace component** - `558c525` (feat)
2. **Task 2: Add global Canvas tab/nav** - `8e4566f` (feat)
3. **Task 3: Add workspace shell tests** - `d57e540` (test)
4. **Task 4: Verify navigation shell** - docs commit (summary and state)

## Files Created/Modified

- `apps/web/src/canvas/KhanectCanvasWorkspace.tsx` - Full-screen standalone Khanect Canvas shell with CanvasEngineHost embedded.
- `apps/web/src/canvas/KhanectCanvasWorkspace.test.tsx` - Tests for blank shell, toolbar, inspector placeholder, and navigation callbacks.
- `apps/web/src/canvas/index.ts` - Exports KhanectCanvasWorkspace from canvas module barrel.
- `apps/web/src/main.tsx` - Adds `canvas` app tab, `#/canvas` hash handling, sidebar nav item, command action, and full-screen canvas render path.
- `.planning/phases/22-canvas-shell/22-02-SUMMARY.md` - Execution summary and validation record.
- `.planning/STATE.md` - Advances execution state to Plan 22-03 and records canvas navigation decisions.

## Decisions Made

- Used existing app tab/hash model instead of adding routing dependency.
- Rendered Canvas outside existing sidebar shell to satisfy full-screen workspace requirement.
- Kept Canvas standalone: no `meetingId`, backend, persistence, Mermaid, AI command, or export wiring in Plan 22-02.
- Used explicit future slots in inspector rather than mock data.

## Deviations from Plan

None. Plan executed as written.

## Known Stubs

| Stub | File | Line | Reason |
|------|------|------|--------|
| Right inspector placeholder | `apps/web/src/canvas/KhanectCanvasWorkspace.tsx` | ~97 | Intentional Phase 22 placeholder for future source, export, status, and AI controls. |
| Local draft status text | `apps/web/src/canvas/KhanectCanvasWorkspace.tsx` | ~27 | Honest non-persistent state until Phase 23 scene persistence. |
| Future links list | `apps/web/src/canvas/KhanectCanvasWorkspace.tsx` | ~119 | Intentional forward markers for later meeting artifacts, transcript evidence, and export jobs. |

All stubs are explicit Phase 22 scope boundaries. None block Plan 22-02 goals.

## Issues Encountered

- Build retained existing Vite large chunk warning from Excalidraw bundle. Build completed successfully.
- Impeccable context loader found no PRODUCT.md or DESIGN.md. Proceeded with project docs and product-register rules.

## User Setup Required

None. No external service configuration required.

## Validation

- `test -f apps/web/src/canvas/KhanectCanvasWorkspace.tsx && grep -q "Khanect Canvas" apps/web/src/canvas/KhanectCanvasWorkspace.tsx`
- `grep -q "canvas" apps/web/src/main.tsx && grep -q "KhanectCanvasWorkspace" apps/web/src/main.tsx`
- `test -f apps/web/src/canvas/KhanectCanvasWorkspace.test.tsx && grep -q "Khanect Canvas" apps/web/src/canvas/KhanectCanvasWorkspace.test.tsx`
- `cd apps/web && npm run test -- KhanectCanvasWorkspace.test.tsx && npm run build`

Result: all passed. Vitest: 1 file, 3 tests passed. Build passed.

## Next Phase Readiness

- Plan 22-03 can polish shell chrome using established full-screen workspace route.
- Phase 23 can attach scene persistence behind CanvasEngineHost without changing global navigation.
- Phase 24 can replace or deepen toolbar behavior while preserving KhanectCanvasWorkspace boundaries.

## Self-Check: PASSED

- Found expected files: `apps/web/src/canvas/KhanectCanvasWorkspace.tsx`, `apps/web/src/canvas/KhanectCanvasWorkspace.test.tsx`, `apps/web/src/canvas/index.ts`, `apps/web/src/main.tsx`, and this summary.
- Found expected task commits: `558c525`, `8e4566f`, `d57e540`.
- Re-ran focused verification: component greps, workspace test, and web build passed.

---
*Phase: 22-canvas-shell*
*Completed: 2026-05-18*
