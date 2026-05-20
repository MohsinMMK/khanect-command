# Plan Review: Step 1 — Design uncompromising whiteboard shell

**Verdict:** ❌ Changes requested

## Findings

1. **No actual Step 1 plan present**  
   `STATUS.md` says Step 1 is in progress, but all Step 1 checklist items remain unchecked. No coherent layout choice, state contract, panel model, zoom/minimap decision, accessibility plan, risk list, or before screenshot reference recorded under Step 1.

2. **Cannot approve design direction without target layout**  
   Prompt explicitly requires one coherent model: Excalidraw/FigJam bottom-center toolbar OR Miro left rail. Current status records neither. Hybrid clutter risk remains unmitigated.

3. **Missing default UI state spec**  
   Step must define `activePanel`/panel default, inspector default, toolbar visibility, quick-add behavior, and error/recovery visibility. Without this, Step 2 can repeat TP-014 failure: starter cards or dashboard chrome still visible first.

4. **Missing single panel/menu architecture**  
   Prompt asks for one `BoardMenu` / `CanvasLibraryPanel` pattern replacing multiple cards. Status does not name component boundary, trigger controls, content groups, or open/close behavior.

5. **Zoom/minimap feasibility unresolved**  
   `Canvas unavailable` diagnosis points to Excalidraw runtime failure. Step 1 must decide what can safely use Excalidraw API vs what must be removed/polished as honest placeholder. No decision recorded.

6. **Accessibility/keyboard plan absent**  
   Need explicit accessible names, roving/tab order strategy, Escape close behavior, shortcut hints, and focus return for panel/modal. None recorded.

## Required before Step 2

Update `STATUS.md` with Step 1 plan including:

- Chosen layout model: bottom-center toolbar or left rail, not both.
- Exact closed/open defaults: no panel, inspector closed, canvas dominant, recovery state rules.
- Single panel/menu component plan: triggers, sections, replacement mapping from starter/library/template/review cards.
- Zoom/minimap/fit decision based on current Excalidraw failure/API feasibility.
- Accessibility + keyboard behavior.
- Risks, especially engine failure and preserving export/template/library/review/frame callbacks.
- Before screenshot path: `taskplane-tasks/TP-015-top-whiteboard-parity/artifacts/before-canvas.png`.

## Approval condition

Resubmit after Step 1 plan exists in `STATUS.md`. Current plan cannot be approved because plan content is missing.
