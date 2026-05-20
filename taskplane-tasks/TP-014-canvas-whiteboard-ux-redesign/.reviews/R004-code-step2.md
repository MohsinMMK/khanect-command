# Code Review — Step 2: Implement canvas-first shell

**Verdict:** ❌ Not approved

## Findings

### Blocking

1. **Toolbar no longer has layout container, so it is not floating and can push canvas engine down.**
   - `KhanectCanvasWorkspace.tsx:467` renders `CanvasToolbar` inside canvas surface, but `CanvasToolbar.tsx` still uses old sidebar/bottom-bar classes: normal-flow `<aside>`, `order-*`, `lg:flex-col`, borders, dark background.
   - Parent surface is not flex/grid for toolbar placement. Result: toolbar becomes normal document-flow block before `CanvasEngineHost`, not overlay island. With `overflow-hidden` + engine `h-full min-h-[560px]`, canvas can be clipped/pushed below toolbar.
   - Fix: make toolbar explicit floating overlay (`absolute z-* ...`) or pass variant/classes and remove old grid/sidebar assumptions before placing inside stage.

2. **Existing workspace tests now fail because moved panels are hidden by default, but tests were not updated.**
   - `activePanel` defaults to `"starter"`; library/templates/frames/Mermaid/AI panels render only behind launcher buttons (`KhanectCanvasWorkspace.tsx:501-678`).
   - Existing tests query labels/actions immediately: `Khanect technical library`, `Canvas template catalog`, `Named frame title`, `Export slides`, Mermaid sync warning, etc. Those elements no longer exist until user clicks panel launcher.
   - Fix: update tests to open required panel first and add coverage for launcher `aria-expanded`/panel visibility. Keep data-flow assertions for insert/export/review.

3. **Inspector launcher does not open inspector.**
   - `KhanectCanvasWorkspace.tsx:489-491` button labelled `Inspector` only calls `setActivePanel(null)`.
   - Inspector remains permanently rendered in right grid column; button neither toggles nor focuses it, and has no `aria-controls`/`aria-expanded`.
   - Step 2 requires floating action for inspector. Current control is misleading/no-op except closing other panels.
   - Fix: wire inspector collapsed/open state or remove/rename button to `Close panel` until Step 4.

4. **Review/status artifacts contradict tracked review.**
   - New `R003-plan-step2.md` says `❌ Not approved — Step 2 implementation plan missing`.
   - `STATUS.md` says `Review R003 | plan Step 2: APPROVE` and marks Step 2 checklist complete.
   - Fix status/review history before delivery. Do not mark Step 2 complete while plan review file rejects it.

### Non-blocking

- Panel launcher lacks close affordance inside panels and no ESC/focus-return behavior. Acceptable for early shell only if recorded for Step 4/accessibility follow-up, but current Step 1/2 plan asked for this explicitly.

## Verification

- `cd apps/web && npm run test -- KhanectCanvasWorkspace CanvasEngineHost` → fails: `sh: vitest: command not found`.
- `cd apps/web && npm run build` → fails: `sh: tsc: command not found`.

## Required fixes

- Convert toolbar to actual floating overlay or restore proper layout container.
- Update component tests for launcher-driven panels and preserved callbacks.
- Wire inspector action honestly.
- Correct `STATUS.md` review history/checklist against `R003` verdict.
