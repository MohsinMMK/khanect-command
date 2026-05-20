# R009 Code Review — Step 4

Verdict: REQUEST CHANGES

## Findings

### P2 — Inspector launcher still does not open inspector

`KhanectCanvasWorkspace` "Inspector" chip only runs `setActivePanel(null)` (`apps/web/src/canvas/KhanectCanvasWorkspace.tsx:489-490`). `CanvasInspector` owns private `open` state and now auto-collapses when no selection (`apps/web/src/canvas/CanvasInspector.tsx:112-114`). Flow: no object selected -> inspector rail collapsed -> click top "Inspector" chip -> only closes active overlay; inspector stays collapsed. Step 4 target says inspector contextual/collapsible and prior plan review explicitly called out launcher contract. Current UI presents launcher but action does not launch.

Fix: make inspector open state controlled by workspace, wire "Inspector" chip to `setInspectorOpen(true)` with `aria-expanded`/`aria-controls`, and preserve auto-open on selection + auto-collapse on deselect where desired.

### P2 — Status file records false review outcomes

`STATUS.md` says `Review R007 | plan Step 4: APPROVE` and `Review R008 | code Step 4: UNKNOWN`, but added review files say R007 verdict `Not approved` and R008 verdict `REQUEST CHANGES`. This makes task state unreliable and hides unresolved plan blockers.

Fix: correct review table entries before marking Step 4 complete. If R008 fix accepted, record R009 outcome separately; do not rewrite failed review history as approve.

## Notes

- R008 collapse bug fixed: selection clear now collapses inspector rail.
- Evidence/regeneration/comment/annotation/vote callbacks remain wired.
- Targeted command run: `cd apps/web && npm run test -- CanvasInspector --run` failed because no matching test file exists.
