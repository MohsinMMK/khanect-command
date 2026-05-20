# Plan Review — Step 3: Implement modern whiteboard toolbar and navigation polish

**Verdict:** ❌ Not approved — Step 3 implementation plan missing.

## Findings

### Blocking

1. **No concrete Step 3 plan exists.**
   - `STATUS.md` only lists checklist items under Step 3.
   - No implementation sequence, component ownership, class/z-index strategy, responsive behavior, or test update plan recorded.
   - Step 3 touches active canvas interactions; checklist alone not enough.

2. **Step 2 is recorded as complete/approved, but review files reject it.**
   - `STATUS.md` says `Review R003 | plan Step 2: APPROVE` and `Review R004 | code Step 2: APPROVE`.
   - `.reviews/R003-plan-step2.md` verdict: `❌ Not approved`.
   - `.reviews/R004-code-step2.md` verdict: `❌ Not approved`.
   - Step 3 plan must start by acknowledging/fixing this status conflict, or work proceeds on false baseline.

3. **Toolbar placement bug from Step 2 is unresolved and belongs in Step 3 plan.**
   - `KhanectCanvasWorkspace.tsx` renders `CanvasToolbar` inside canvas surface.
   - `CanvasToolbar.tsx` still returns normal-flow sidebar/bottom-bar `<aside>` with dark dashboard styling.
   - Plan must explicitly convert toolbar to absolute floating island and ensure it does not push/clip `CanvasEngineHost`.

4. **Zoom/navigation and dot-grid already partly implemented in Step 2, but plan does not define ownership.**
   - Workspace has dotted background and disabled bottom-right controls already.
   - `CanvasEngineHost` also enables Excalidraw `gridModeEnabled={true}`.
   - Plan must decide whether Step 3 keeps workspace-level background, uses engine grid only, or adjusts layering. Avoid duplicate/noisy grid and pointer-event regressions.

5. **Honest placeholder behavior not specified enough.**
   - Step prompt allows polished placeholders if zoom cannot be safely wired.
   - Plan must define exact labels/aria for disabled zoom/fit controls, so users know controls are unavailable/not fake.
   - Current `Fit soon` needs accessible explanation, not only disabled text.

6. **No regression test plan for toolbar/navigation.**
   - Existing tests already need launcher updates after Step 2.
   - Step 3 needs intended assertions for active tool state, accessible names, shortcuts as secondary hints, export/delete/clear callbacks, and zoom placeholder labels.
   - Also record that local tests currently fail because `vitest`/tooling missing, but still state target commands.

## Required before approval

Update `STATUS.md` with Step 3 plan containing:

- Implementation order: fix toolbar floating placement first, then icon-led buttons, then shortcuts/aria, then nav controls/grid polish, then tests.
- Exact `CanvasToolbar` target DOM/classes: absolute/fixed position, z-index, pointer-events, mobile horizontal scroll, desktop compact island.
- Tool model: icon/label/shortcut mapping, active state, `aria-pressed`, accessible button names, titles/tooltips.
- Edit/export action grouping: keep delete/clear/export reachable without bloating drawing toolbar.
- Zoom/nav decision: real engine wiring vs honest disabled placeholders; exact labels and disabled reasons.
- Grid/background decision: workspace dot grid vs Excalidraw grid; layering and pointer-event safety.
- Test plan: update workspace tests for launcher panels plus add toolbar/nav assertions.
- Status cleanup: correct R003/R004 verdicts and Step 2 status before marking Step 3 ready.

## Notes

Good direction: Step 3 can resolve major Step 2 toolbar blocker. But current plan is only task checklist, and status history is contradictory. Need executable plan before implementation.
