# Task: TP-015 - Top Whiteboard Parity Push

**Created:** 2026-05-21
**Size:** L

## Review Level: 2 (Plan and Code)

**Assessment:** Aggressive frontend UX refactor touches canvas shell, engine host fallback, toolbar, inspector, tests, and Playwright/browser QA artifacts. Requires plan/code review to avoid breaking existing canvas persistence/export/review features.
**Score:** 5/8 — Blast radius: 2, Pattern novelty: 2, Security: 0, Reversibility: 1

## Mission

Make Khanect Canvas visibly comparable to top-tier whiteboard software (Excalidraw, Miro, FigJam, Lucidspark-style experiences), not merely “somewhat improved.” The operator rejected the current result as still not close.

Current known problems:
- First impression still shows admin/dashboard chrome and large cards.
- `activePanel` defaults to `starter`, so cards still cover the canvas.
- Canvas status can show `Canvas unavailable`; this must be diagnosed and fixed or clearly contained.
- Left/top controls still feel like app dashboard controls rather than whiteboard-native controls.
- Inspector still consumes too much attention when no object is selected.
- Visual parity requires empty-canvas-first, bottom/center or left compact tools, template modal, hidden contextual inspector, true zoom/minimap behavior where feasible, and screenshot QA evidence.

## Competitor Feature Targets

Use these product truths from current references:
- **Excalidraw:** minimal canvas, compact tool strip, library/sidebar only on demand, sketch/drawing-first, export, command palette/library, flowcharts, elbow arrows, scene search, element linking.
- **Miro:** infinite board, left creation toolbar, templates opened from toolbar/modal, board navigation/minimap/zoom, frames, connectors, Mermaid/shape libraries, broad integrations/workshop patterns.
- **FigJam:** simple collaborative board regions, bottom main tools/object bar, sticky notes as first-class tool, sections, widgets/stamps/reactions, lightweight playful controls.
- **Lucidspark/Mural class:** structured brainstorms, facilitation controls, timer/voting/stamps, templates, clear workshop mode.

## Dependencies

- **Task:** TP-014 (Canvas Whiteboard UX Redesign complete.)
- **External:** Local app stack available at `http://localhost:5173/` if browser QA runs. Playwright may be installed in temp `/tmp` only; do not commit it. `agent_browser` extension may be unavailable; attempt it only if available and record result.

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
- `infra/docker/compose.local.yml`

## Environment

- **Workspace:** `apps/web`
- **Services:** Docker Compose local stack optional but preferred for screenshot QA.
- **Browser QA:** Use Playwright CLI/script for before/after screenshots. If `agent_browser` CLI is unavailable, record that as tooling limitation, but Playwright evidence is required.

## File Scope

- `apps/web/src/canvas/**/*`
- `apps/web/src/styles.css`
- `apps/web/src/**/*.test.*`
- `taskplane-tasks/TP-015-top-whiteboard-parity/*`
- `.planning/**/*canvas*` or `.planning/phases/**/*canvas*` only if existing planning docs need status update

## Required UX Outcome

The default Canvas view must look like a modern whiteboard before any click:
- No large starter/library/template/review cards open by default.
- Canvas is visually dominant with subtle grid/dots and no dashboard panels covering it.
- Tools are compact and iconic: either Miro-style left rail or FigJam/Excalidraw-style bottom/center bar. Choose one coherent model, not both competing.
- Templates/library/review/smart-layout open through one clean side sheet/modal, not many floating cards.
- Inspector hidden/collapsed by default; only opens for selected object or explicit click.
- Header minimized; no heavy black SaaS chrome inside the whiteboard workspace if it harms parity.
- Add real or visibly honest navigation: zoom in/out/reset/fit if engine API supports it; otherwise remove disabled visual noise and create a clean placeholder only in status area.
- Add first-class sticky/section/frame affordances (even if implemented through existing template/review object insertion) so FigJam/Miro parity is visible.
- If Excalidraw engine fails, show a polished centered recovery state and capture console error; do not let the UI pretend the board is usable.

## Steps

### Step 0: Evidence preflight and failure diagnosis
- [ ] Read all required source/test files.
- [ ] Capture current Canvas screenshot with Playwright after login and Canvas navigation; save under task folder artifacts.
- [ ] Attempt `agent_browser` QA if binary is available; if not, record exact unavailable message.
- [ ] Diagnose whether `Canvas unavailable` is real engine failure, stale container, import/runtime issue, or screenshot/browser state issue.
- [ ] Run targeted baseline tests for canvas components and record output.

### Step 1: Design uncompromising whiteboard shell

**Plan-review checkpoint**

- [ ] Choose a coherent target layout: Excalidraw/FigJam bottom-center toolbar OR Miro left rail. Avoid hybrid clutter.
- [ ] Define exact default open/closed states: no panel open by default; inspector closed; toolbar visible; optional quick-add minimized.
- [ ] Define one `BoardMenu` / `CanvasLibraryPanel` pattern replacing multiple cards.
- [ ] Define actual zoom/minimap/fit feasibility against Excalidraw API; decide implement vs remove placeholder.
- [ ] Define accessibility names and keyboard handling.
- [ ] Record plan, risks, and before screenshot path in `STATUS.md`.

### Step 2: Implement empty-canvas-first layout
- [ ] Set default panel state to none/null and remove starter card from first impression.
- [ ] Replace multiple floating content cards with one clean on-demand side sheet/modal/menu.
- [ ] Minimize header and status pills; make whiteboard surface dominant.
- [ ] Ensure canvas engine recovery/error state is polished and centered if engine is unavailable.
- [ ] Preserve existing template/library/review/frame/export callbacks.

### Step 3: Implement toolbar and creation parity
- [ ] Refactor `CanvasToolbar` into a cleaner competitor-grade toolbar with icons, tooltips/shortcuts, active state, and grouped creation/edit/export actions.
- [ ] Add visible quick-create affordances for sticky note, section/frame, connector/arrow, and text using existing insertion mechanisms where possible.
- [ ] Keep export controls available but not dominant on the primary drawing toolbar.
- [ ] Ensure toolbar does not overlap panel launcher or block canvas interaction.

### Step 4: Implement navigation/minimap/inspector parity
- [ ] Wire zoom in/out/reset/fit to Excalidraw API if feasible; otherwise remove disabled buttons from primary UI and document limitation.
- [ ] Add a polished minimap/board overview placeholder or real scene overview if feasible; it must look intentional, not disabled clutter.
- [ ] Make inspector closed by default, lightweight when opened, and auto-open only on object selection if appropriate.
- [ ] Make no-selection state tiny and non-dominant.

### Step 5: Tests and dual browser QA
- [ ] Update/add tests proving no cards are open by default, toolbar is present, panel/menu opens on demand, inspector closed by default, and existing insertion/export flows still work.
- [ ] Run targeted canvas tests.
- [ ] Run FULL web test suite: `npm run test` from `apps/web`.
- [ ] Run web build: `npm run build` from `apps/web`.
- [ ] Use Playwright to capture after screenshot and basic interaction evidence under task folder artifacts.
- [ ] Attempt agent-browser QA and record exact result; if binary missing, do not block completion, but include remediation note.

### Step 6: Documentation and delivery

**Code review checkpoint**

- [ ] Update `STATUS.md` with before/after screenshot paths, test/build results, and remaining parity gaps.
- [ ] Update relevant planning docs only if they already track canvas UI state.
- [ ] Verify no infra/secrets/deploy changes.
- [ ] Create `.DONE` only after completion criteria pass.

## Completion Criteria

- [ ] Default Canvas screenshot has no large open cards and no always-open heavy inspector.
- [ ] Canvas surface is dominant and visually resembles modern whiteboard software.
- [ ] Toolbar is coherent, compact, and competitor-grade.
- [ ] Templates/library/review/frames are reachable on demand via one clean UI pattern.
- [ ] `Canvas unavailable` is diagnosed and either fixed or shown with high-quality recovery UI and recorded error.
- [ ] Playwright before/after screenshot artifacts exist.
- [ ] Tests/build pass or blockers are explicit with exact command/output summary.

## Do NOT

- Do not remove existing persistence, export, evidence, review-widget, library, template, or frame behavior.
- Do not add paid APIs, SaaS dependencies, or network-only UX.
- Do not commit Playwright temp installs, browser binaries, screenshots outside task artifacts, or secrets.
- Do not make VPS/DNS/proxy/firewall/Caddy/Compose/deploy/release changes.
- Do not fake features; if real zoom/minimap cannot be implemented safely, keep UI honest and non-distracting.

---

## Amendments
