# Task: TP-016 - Canvas Engine and Parity Gap Fix

**Created:** 2026-05-21
**Size:** L

## Review Level: 3 (Full)

**Assessment:** Fixes runtime Excalidraw crash, drawing availability, browser QA, and final whiteboard parity. Touches embedded third-party canvas runtime, imperative API commands, tests, and UX. Needs plan, code, and final test review.
**Score:** 6/8 — Blast radius: 2, Pattern novelty: 2, Security: 0, Reversibility: 2

## Mission

Fix all remaining Canvas gaps from TP-015 so Khanect Canvas is actually usable and credibly close to top whiteboard software.

Current unacceptable gaps:
- Canvas shows **“Whiteboard engine paused”** / **“Canvas unavailable”** in browser QA.
- TP-015 diagnosed real Excalidraw runtime failure: React maximum update depth in `@excalidraw/excalidraw` `DefaultMainMenu` / `LayerUI`.
- Drawing disabled until engine recovers; whiteboard parity is impossible while canvas engine is down.
- Review artifact whitespace exists from TP-015 (`git diff --check master..orch...` showed trailing spaces in review markdown). Do not repeat or leave new whitespace issues.
- Need final screenshot evidence showing usable canvas, not paused recovery state.

## Dependencies

- **Task:** TP-015 (Top Whiteboard Parity Push complete.)
- **External:** Local app stack or local Vite available for browser QA. Playwright may be installed in temp `/tmp` only. No deploy/release.

## Context to Read First

**Tier 2:**
- `taskplane-tasks/CONTEXT.md`

**Tier 3:**
- `taskplane-tasks/TP-015-top-whiteboard-parity/STATUS.md`
- `taskplane-tasks/TP-015-top-whiteboard-parity/artifacts/after-body.txt`
- `taskplane-tasks/TP-015-top-whiteboard-parity/artifacts/after-preinteraction-body.txt`
- `apps/web/src/canvas/CanvasEngineHost.tsx`
- `apps/web/src/canvas/KhanectCanvasWorkspace.tsx`
- `apps/web/src/canvas/CanvasToolbar.tsx`
- `apps/web/src/canvas/CanvasInspector.tsx`
- `apps/web/src/canvas/canvasTypes.ts`
- `apps/web/src/canvas/CanvasEngineHost.test.tsx`
- `apps/web/src/canvas/KhanectCanvasWorkspace.test.tsx`
- `apps/web/package.json`

## Environment

- **Workspace:** `apps/web`
- **Browser QA:** Playwright screenshot evidence required.
- **Review agents:** Review Level 3 required: plan review, code review, final test/evidence review.

## File Scope

- `apps/web/src/canvas/**/*`
- `apps/web/src/**/*.test.*`
- `taskplane-tasks/TP-016-canvas-engine-parity-gap-fix/*`
- `taskplane-tasks/TP-015-top-whiteboard-parity/.reviews/*.md` only if cleaning whitespace artifacts is safe and review history remains semantically unchanged
- `.planning/**/*canvas*` only if status docs already track canvas engine readiness

## Required Outcome

- Browser QA screenshot must show canvas engine loaded and usable, not paused/unavailable.
- Excalidraw React maximum update depth loop must be eliminated or bypassed safely.
- Drawing/selecting basic objects must work in browser automation or be proven through a reliable runtime smoke path.
- Whiteboard shell from TP-015 remains: empty-canvas-first, bottom toolbar, board menu, collapsed inspector, minimap/navigation.
- No new fake UI: if a feature is not real, keep it honest and non-distracting.
- `git diff --check` must pass for the final integrated diff.

## Likely Technical Approach Ideas

Worker must investigate and choose; do not blindly apply all:
- Excalidraw default UI may be causing React 19 maximum update depth via `DefaultMainMenu` / `LayerUI`. Try disabling default Excalidraw UI/actions using supported props/options or children composition so Khanect-owned toolbar is the only chrome.
- Check `@excalidraw/excalidraw` compatibility with React 19. If incompatible, isolate with prop changes first; dependency downgrade/upgrade only if tests/build remain safe and lockfiles handled correctly.
- Audit `onChange`, `onPointerUpdate`, `onExcalidrawAPI`, `initialData`, `activeTool`, `updateScene`, and status state loops for unstable object/function refs.
- Ensure `initialData` and UI options are memoized and not recreated in a way that causes Excalidraw internal loops.
- Avoid repeatedly setting active tool/status on every render.
- If hiding default UI fixes engine, verify existing exports, scene persistence, image add, delete, clear, zoom/fit still work or degrade honestly.

## Steps

### Step 0: Reproduce, capture, and isolate root cause
- [ ] Read TP-015 STATUS and artifacts to understand current failure.
- [ ] Run current canvas in browser automation and capture failing screenshot/console log under this task artifacts.
- [ ] Reproduce or capture React maximum update depth stack/console details.
- [ ] Inspect `CanvasEngineHost` for unstable props/effects and Excalidraw UI usage.
- [ ] Run targeted baseline tests and record exact output.

### Step 1: Design crash fix with review

**Plan-review checkpoint**

- [ ] Identify most likely root cause and chosen fix path.
- [ ] Define fallback plan if first fix fails.
- [ ] Define runtime smoke criteria: engine ready, no paused message, basic object insertion/drawing, toolbar still usable.
- [ ] Define test updates and screenshot evidence plan.
- [ ] Define whitespace cleanup policy for TP-015 review artifacts or new artifacts.
- [ ] Record plan and risks in `STATUS.md`.

### Step 2: Implement Excalidraw engine recovery
- [ ] Apply minimal safe fix to eliminate the React maximum update depth loop.
- [ ] Ensure `CanvasEngineHost` reports `ready` in browser when loaded.
- [ ] Preserve scene persistence callbacks and selected element propagation.
- [ ] Preserve clear/delete/export/image/zoom-fit commands or make limitations explicit.
- [ ] Add/adjust tests covering engine ready/recovery behavior where feasible.

### Step 3: Verify drawing and parity interactions
- [ ] Use Playwright to confirm browser canvas no longer shows `Whiteboard engine paused` or `Canvas unavailable` recovery content.
- [ ] Verify at least one basic creation path: shape via toolbar/keyboard or programmatic insertion through existing UI.
- [ ] Verify Board menu opens and library/template/review sections remain reachable.
- [ ] Verify inspector remains collapsed by default and does not dominate canvas.
- [ ] Capture after screenshot under task artifacts.

### Step 4: Clean artifact quality and final polish
- [ ] Run `git diff --check` and fix source/task artifact whitespace issues in this task's final diff.
- [ ] If TP-015 review markdown whitespace remains in current branch, clean it without changing review meaning, or explicitly record why not modified.
- [ ] Ensure top whiteboard parity shell still visually matches TP-015 after engine fix.
- [ ] Update tests if UI text changed.

### Step 5: Full verification and final review

**Code review checkpoint**

**Test-review checkpoint**

- [ ] Run targeted canvas tests.
- [ ] Run FULL web test suite: `npm run test` from `apps/web`.
- [ ] Run web build: `npm run build` from `apps/web`.
- [ ] Run browser QA with Playwright and save screenshot/console/body artifacts.
- [ ] Record all commands/results and remaining gaps in `STATUS.md`.
- [ ] Create `.DONE` only after reviews/tests/browser QA pass.

## Completion Criteria

- [ ] Browser screenshot shows usable canvas, not engine paused/unavailable.
- [ ] No React maximum update depth crash in console during browser QA.
- [ ] At least one basic drawing/creation workflow verified.
- [ ] Existing Khanect canvas features remain reachable.
- [ ] Targeted tests, full tests, and build pass.
- [ ] `git diff --check` passes.
- [ ] Review agents completed plan, code, and final test/evidence reviews.

## Do NOT

- Do not remove persistence/export/template/library/review/frame behavior.
- Do not hide engine failure by only deleting the warning while drawing remains broken.
- Do not commit Playwright temp installs, browser binaries, secrets, or unrelated lockfile churn.
- Do not make VPS/DNS/proxy/firewall/Caddy/Compose/deploy/release changes.
- Do not fake parity: browser screenshot must prove engine availability.

---

## Amendments
