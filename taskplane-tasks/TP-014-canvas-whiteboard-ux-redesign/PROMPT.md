# Task: TP-014 - Canvas Whiteboard UX Redesign

**Created:** 2026-05-20
**Size:** L

## Review Level: 2 (Plan and Code)

**Assessment:** Redesign touches multiple frontend canvas components, visual hierarchy, keyboard/tool affordances, tests, and existing persistence/export flows. Needs plan/code review to avoid breaking canvas functionality while improving UX.
**Score:** 5/8 — Blast radius: 2, Pattern novelty: 2, Security: 0, Reversibility: 1

## Mission

Make Khanect Canvas look and feel much closer to modern whiteboard tools: Excalidraw-style drawing focus, Miro-style templates/frames, and FigJam-style stickies/review affordances.

The current UI looks like an admin dashboard around a blank canvas. Redesign it so canvas is the hero: large open drawing surface, floating compact tools, collapsible contextual panels, template/library drawer/modal, dot-grid/infinite-canvas feel, zoom/navigation controls, and polished whiteboard visual language.

## Dependencies

- **Task:** TP-013 (Phase 33 Exports and Docs complete.)
- **External:** Local web tooling available. No VPS/DNS/proxy/firewall/Caddy/Compose changes. No deploy/release.

## Context to Read First

**Tier 2:**
- `taskplane-tasks/CONTEXT.md`

**Tier 3:**
- `apps/web/src/canvas/KhanectCanvasWorkspace.tsx`
- `apps/web/src/canvas/CanvasToolbar.tsx`
- `apps/web/src/canvas/CanvasInspector.tsx`
- `apps/web/src/canvas/CanvasEngineHost.tsx`
- `apps/web/src/canvas/KhanectCanvasWorkspace.test.tsx`
- `apps/web/src/canvas/CanvasEngineHost.test.tsx`
- `apps/web/src/styles.css`
- `apps/web/package.json`

## Environment

- **Workspace:** `apps/web`
- **Services required:** local test/build tooling only. Running Docker stack optional for manual browser QA.
- **Design references:** Excalidraw = minimal floating drawing tools; Miro = templates/frames/navigation; FigJam = stickies/comments/workshop feel.

## File Scope

- `apps/web/src/canvas/**/*`
- `apps/web/src/styles.css`
- `apps/web/src/**/*.test.*`
- `taskplane-tasks/TP-014-canvas-whiteboard-ux-redesign/*`
- `.planning/**/*canvas*` or `.planning/phases/**/*canvas*` only if existing planning docs need status update

## UX Targets

- Canvas occupies most screen; no permanent giant onboarding cards covering workspace.
- Tools are compact, icon-led, floating, keyboard-shortcut aware.
- Help, templates, library, smart layout, review widgets move into drawers/modals/popovers instead of canvas-blocking panels.
- Inspector is contextual and collapsed/minimal when no object selected.
- Canvas has subtle dot/grid background, zoom controls, and infinite-board feel.
- Visual style feels whiteboard-native: soft shadows, light surface, rounded floating controls, fewer heavy borders/pills.
- Existing core functions remain: select/shape/draw/eraser/hand, templates/library insertion, review metadata, evidence inspector, persistence, exports.

## Steps

### Step 0: Preflight and current-state map
- [ ] Read required canvas files and tests.
- [ ] Identify current layout ownership: shell, toolbar, inspector, canvas engine, starter/template cards.
- [ ] Run targeted baseline tests before changes: `npm run test -- KhanectCanvasWorkspace CanvasEngineHost` from `apps/web` if supported, otherwise closest vitest file targets.
- [ ] Record baseline failures or current limitations in `STATUS.md`.

### Step 1: Design target layout and component boundaries

**Plan-review checkpoint**

- [ ] Define final layout: top app bar, floating drawing toolbar, canvas stage, bottom-right zoom/nav controls, optional drawers, inspector behavior.
- [ ] Decide which existing card sections become drawer/modal/popover content.
- [ ] Define responsive behavior for narrow/mobile screens.
- [ ] Define accessible labels, keyboard hints, focus behavior, and empty states.
- [ ] Record plan and risks in `STATUS.md` before implementation.

### Step 2: Implement canvas-first shell
- [ ] Refactor `KhanectCanvasWorkspace` so blank canvas/stage dominates viewport.
- [ ] Move starter/help, frames/templates, library, smart layout, and review widgets out of permanent large canvas cards into collapsible drawers/modals/popovers.
- [ ] Add top/side floating actions for opening library/templates/review/inspector.
- [ ] Preserve all existing callbacks and data flows for template/library/review/export/persistence.

### Step 3: Implement modern whiteboard toolbar and navigation polish
- [ ] Refactor `CanvasToolbar` into compact icon-led floating toolbar resembling Excalidraw/Miro/FigJam patterns.
- [ ] Show keyboard shortcuts as small secondary labels/tooltips, not dominant menu text.
- [ ] Add visible active-tool state and accessible button names.
- [ ] Add bottom-right zoom/navigation controls or polished placeholders if engine zoom cannot be safely wired.
- [ ] Add dot-grid or subtle infinite-canvas background without degrading Excalidraw engine interaction.

### Step 4: Implement contextual inspector and visual polish
- [ ] Refactor `CanvasInspector` so no-selection state is compact/collapsible and selected-object state is useful.
- [ ] Organize inspector sections into clear tabs/groups such as Style, Evidence/Data, Comments/Review if feasible with current data.
- [ ] Reduce heavy dark/sidebar feel where it clashes with whiteboard surface, while preserving contrast/accessibility.
- [ ] Apply cohesive whiteboard styling: softer borders, shadows, spacing, hover/selected states, fewer pills.

### Step 5: Tests, build, and manual QA evidence
- [ ] Update/add component tests for toolbar labels/active states, drawer/modal availability, inspector collapsed/no-selection behavior, and existing canvas smoke flows.
- [ ] Run FULL web test suite: `npm run test` from `apps/web`.
- [ ] Run web build: `npm run build` from `apps/web`.
- [ ] If browser tooling is available, capture before/after or verify manually at `http://localhost:5173/` and record evidence path/status in `STATUS.md`.

### Step 6: Documentation and delivery

**Code review checkpoint**

- [ ] Record final UX changes and verification in `STATUS.md`.
- [ ] Update relevant planning docs only if they already track canvas UI state.
- [ ] Ensure no infra/secrets/deploy changes were made.
- [ ] Create `.DONE` only after implementation, tests/build, and verification complete.

## Completion Criteria

- [ ] Canvas visually reads as modern whiteboard, not admin dashboard.
- [ ] Permanent giant onboarding/library cards no longer block main canvas.
- [ ] Floating compact toolbar exists and current tools remain usable.
- [ ] Template/library/review functionality remains reachable and test-covered.
- [ ] Inspector is collapsed/contextual when nothing selected.
- [ ] Dot-grid/infinite-canvas visual feel and zoom/navigation controls are present.
- [ ] Tests/build pass or blocker is explicit with exact failing command/output summary.

## Do NOT

- Do not remove working canvas engine, persistence, export, evidence, or review-widget behavior.
- Do not make backend schema/API changes unless absolutely required.
- Do not make infra, VPS, DNS, proxy, firewall, Caddy, Compose, deploy, or release changes.
- Do not use external paid APIs or SaaS.
- Do not fake functionality: if a control is visual-only, label/status it honestly.
- Do not commit secrets.

---

## Amendments
