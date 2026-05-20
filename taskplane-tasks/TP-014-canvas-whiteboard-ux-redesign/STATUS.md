# TP-014: Canvas Whiteboard UX Redesign — Status

**Current Step:** Step 0: Preflight and current-state map
**Status:** ⬜ Not Started
**Last Updated:** 2026-05-20
**Review Level:** 2
**Review Counter:** 0
**Iteration:** 0
**Size:** L

---

### Step 0: Preflight and current-state map
**Status:** ⬜ Not Started

- [ ] Required canvas files and tests read
- [ ] Current layout ownership identified: shell, toolbar, inspector, engine, starter/template cards
- [ ] Targeted baseline tests run before changes
- [ ] Baseline failures/current limitations recorded

---

### Step 1: Design target layout and component boundaries
**Status:** ⬜ Not Started

- [ ] Final layout defined: top app bar, floating toolbar, canvas stage, zoom/nav controls, drawers, inspector behavior
- [ ] Existing card sections mapped to drawer/modal/popover content
- [ ] Responsive behavior defined
- [ ] Accessible labels, keyboard hints, focus behavior, and empty states defined
- [ ] Plan and risks recorded

---

### Step 2: Implement canvas-first shell
**Status:** ⬜ Not Started

- [ ] `KhanectCanvasWorkspace` refactored so canvas/stage dominates viewport
- [ ] Starter/help, frames/templates, library, smart layout, and review widgets moved out of permanent large canvas cards
- [ ] Floating actions added for library/templates/review/inspector
- [ ] Existing callbacks and data flows preserved

---

### Step 3: Implement modern whiteboard toolbar and navigation polish
**Status:** ⬜ Not Started

- [ ] `CanvasToolbar` refactored into compact icon-led floating toolbar
- [ ] Keyboard shortcuts shown as secondary hints/tooltips
- [ ] Active-tool state and accessible button names present
- [ ] Bottom-right zoom/navigation controls or honest placeholders added
- [ ] Dot-grid/infinite-canvas background added without breaking interactions

---

### Step 4: Implement contextual inspector and visual polish
**Status:** ⬜ Not Started

- [ ] `CanvasInspector` no-selection state compact/collapsible
- [ ] Selected-object state remains useful and contextual
- [ ] Inspector sections organized into clear groups/tabs where feasible
- [ ] Heavy dashboard visual style reduced; whiteboard styling applied

---

### Step 5: Tests, build, and manual QA evidence
**Status:** ⬜ Not Started

- [ ] Component tests updated/added for toolbar, drawers/modals, inspector, and smoke flows
- [ ] FULL web test suite run: `npm run test` from `apps/web`
- [ ] Web build run: `npm run build` from `apps/web`
- [ ] Manual/browser QA recorded if tooling available

---

### Step 6: Documentation and delivery
**Status:** ⬜ Not Started

- [ ] Final UX changes and verification recorded
- [ ] Relevant planning docs updated only if already tracking canvas UI state
- [ ] No infra/secrets/deploy changes verified
- [ ] `.DONE` created after all completion criteria met

---

## Reviews

| # | Type | Step | Verdict | File |
|---|------|------|---------|------|

---

## Discoveries

| Date | Item | Notes |
|------|------|-------|
| 2026-05-20 | Task created | User wants canvas to look much closer to Excalidraw/Miro/FigJam; current screenshot reads as dashboard/admin UI, not whiteboard. |

---

## Blockers

_None yet._
