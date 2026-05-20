# Plan Review — Step 1: Design target layout and component boundaries

**Verdict:** ❌ Not approved — no Step 1 plan present yet.

## Findings

### Blocking

1. **Step 1 status still `Not Started`.**
   - `STATUS.md` has no target layout, component boundary plan, responsive rules, accessibility plan, or risk list.
   - Review checkpoint requires plan recorded before implementation.

2. **No mapping from existing permanent cards to new surfaces.**
   - Need explicit destination for starter/help, frames/templates, library, smart layout, review widgets, Mermaid/AI scene, exports.
   - Must preserve current callbacks/data flows.

3. **No component ownership/boundary design.**
   - Need define what remains in `KhanectCanvasWorkspace` vs extracted drawer/modal/popover components vs `CanvasToolbar` vs `CanvasInspector` vs `CanvasEngineHost`.
   - Without boundaries, high risk of giant workspace component getting more complex.

4. **No accessibility/focus behavior plan.**
   - Need labels, keyboard shortcut hints, focus trap/return for drawers/modals, ESC behavior, active-tool announcement, non-blocking empty states.

5. **No responsive behavior.**
   - Need narrow/mobile layout for toolbar, drawers, inspector, top bar, zoom controls.

## Required before approval

Record Step 1 plan in `STATUS.md` covering:

- Final layout zones: top app bar, canvas stage, floating toolbar, bottom-right zoom/nav, drawers/modals/popovers, contextual inspector.
- Existing-card migration matrix: current section → new UI surface → trigger → preserved callbacks/state.
- Component boundaries and proposed files/components.
- Responsive rules for desktop/tablet/mobile widths.
- Accessibility/focus plan: ARIA labels, shortcuts, focus trap/return, ESC/close, keyboard-only access, empty states.
- Risk list: Excalidraw pointer-event overlays, export/persistence regressions, visual-only zoom honesty, test gaps due missing dependencies.

## Notes

Step 0 looks adequate: files read, ownership mapped, baseline test attempted, failure recorded as `vitest: command not found`. Proceed only after Step 1 design exists in `STATUS.md`.
