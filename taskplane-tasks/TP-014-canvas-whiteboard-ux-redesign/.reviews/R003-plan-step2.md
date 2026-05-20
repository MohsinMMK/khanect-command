# Plan Review — Step 2: Implement canvas-first shell

**Verdict:** ❌ Not approved — Step 2 implementation plan missing.

## Findings

### Blocking

1. **No Step 2 plan recorded.**
   - `STATUS.md` only marks Step 2 `In Progress` and repeats task checklist.
   - No implementation sequence, component ownership, drawer state model, or migration map exists for `KhanectCanvasWorkspace`.

2. **Step 1 review history/status inconsistent.**
   - Existing reviews in `.reviews/` show R001 and R002 as **not approved**.
   - `STATUS.md` says “Plan review returned APPROVE before implementation.” That conflicts with review files.
   - Fix status before using Step 1 as approved foundation.

3. **Existing card migration too broad for safe implementation.**
   - Current workspace has many absolute overlays: welcome/upload, frames/export, smart layout, library, review widgets, templates, Mermaid source, AI scene.
   - Step 2 plan must define each current section → target surface → trigger button → close behavior → preserved state/callbacks.
   - Without matrix, high risk of lost template/library/review/export/persistence flow.

4. **No concrete component boundary plan.**
   - Need decide whether Step 2 creates `CanvasResourceDrawer`, `CanvasQuickActions`, `CanvasWelcomePanel`, etc., or keeps surfaces local.
   - Need define what stays in `KhanectCanvasWorkspace` versus extracted components.
   - Current file already large; Step 2 can worsen maintainability.

5. **No accessibility/focus details for drawers/popovers.**
   - Need `aria-controls`, `aria-expanded`, drawer labels, ESC/close behavior, focus return to opener, keyboard-only access.
   - Drawer/modals must not trap pointer/focus over canvas when closed.

6. **No regression/test plan for Step 2.**
   - Existing tests cannot run because `vitest` missing, but plan still needs intended test updates/queries.
   - Need protect existing insert/export callbacks and status messages through component tests where possible.

## Required before approval

Update `STATUS.md` with Step 2 plan containing:

- Implementation order, preferably small commits: shell layout first, quick actions, drawer extraction, card removal, status cleanup.
- Card migration matrix:
  - welcome/upload
  - frames/export
  - smart layout
  - library
  - review widgets
  - templates
  - Mermaid source
  - AI scene JSON
- State model: active drawer/modal id, open/close helpers, default collapsed state, mobile behavior.
- Component boundaries/files and props, including preserved callbacks/state for each extracted surface.
- Accessibility behavior: labels, `aria-expanded`, focus return, ESC close, role/region/dialog choice.
- Pointer-event/z-index rules so closed panels never block `CanvasEngineHost` interactions.
- Step 2 verification plan despite missing dependencies: intended targeted tests, build, and manual smoke checks.
- Correct review table/history: R001/R002 were not approved unless newer approving review file exists.

## Notes

Good target direction from Step 1 notes: canvas-first hero, drawers instead of permanent cards, floating action chips, honest zoom placeholders later. But Step 2 needs executable plan before implementation.
