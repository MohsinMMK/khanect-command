# Task: TP-018 - Canvas Component Runtime Tests

**Created:** 2026-05-21
**Size:** M

## Review Level: 2 (Plan and Code)

**Assessment:** Focused test expansion for CanvasEngineHost/toolbar/inspector runtime behavior. Touches test files and possibly small selectors/hooks only. Needs review because it guards recent Excalidraw crash fix.
**Score:** 4/8 — Blast radius: 1, Pattern novelty: 2, Security: 0, Reversibility: 1

## Mission

Split from failed TP-017: add production-grade component/runtime tests for Khanect Canvas core runtime only, with no browser/e2e scope.

## Dependencies

- **Task:** TP-016 (Canvas Engine and Parity Gap Fix complete.)

## Context to Read First

**Tier 2:**
- `taskplane-tasks/CONTEXT.md`

**Tier 3:**
- `taskplane-tasks/TP-016-canvas-engine-parity-gap-fix/STATUS.md`
- `apps/web/src/canvas/CanvasEngineHost.tsx`
- `apps/web/src/canvas/CanvasEngineHost.test.tsx`
- `apps/web/src/canvas/CanvasToolbar.tsx`
- `apps/web/src/canvas/CanvasInspector.tsx`
- `apps/web/src/canvas/canvasTypes.ts`
- `apps/web/package.json`

## Environment

- **Workspace:** `apps/web`
- **Services:** none required; tests run in Vitest/jsdom.

## File Scope

- `apps/web/src/canvas/CanvasEngineHost.test.tsx`
- `apps/web/src/canvas/CanvasToolbar.test.tsx` if created
- `apps/web/src/canvas/CanvasInspector.test.tsx` if created
- `apps/web/src/canvas/CanvasEngineHost.tsx` only if tiny testability hook needed
- `apps/web/package.json` only if adding focused npm script
- `taskplane-tasks/TP-018-canvas-component-runtime-tests/*`

## Steps

### Step 0: Baseline and gap list
- [ ] Read required files and TP-016 evidence.
- [ ] Run existing canvas component tests.
- [ ] Inventory already-covered runtime behavior in `CanvasEngineHost.test.tsx`; existing coverage includes ready state, scene-update dedupe, default chrome config, and PNG/SVG export.
- [ ] Record current test count and only uncovered gaps in `STATUS.md`.

### Step 1: Plan focused runtime coverage

**Plan-review checkpoint**

- [ ] Define exact tests only for uncovered engine/runtime gaps; do not duplicate existing ready, dedupe, default chrome config, or PNG/SVG export coverage.
- [ ] Define toolbar/inspector component coverage if separate tests are useful.
- [ ] Define npm script if needed.
- [ ] Record plan/risks in `STATUS.md`.

### Step 2: Implement CanvasEngineHost runtime tests
- [ ] Extend tests only where Step 0 found uncovered behavior.
- [ ] Add or tighten tests for active tool API calls, delete/clear command behavior, zoom/fit behavior, and error/empty export paths where feasible.
- [ ] Do not add duplicate assertions for behavior already covered by existing runtime tests.

### Step 3: Implement toolbar/inspector component tests
- [ ] Add/extend tests for toolbar accessible names, active state, quick-create buttons, export actions.
- [ ] Add/extend tests for inspector collapsed/default and selected-object behavior if feasible without full workspace.
- [ ] Prefer role/text queries; add test ids only if unavoidable.

### Step 4: Verification and delivery

**Code review checkpoint**

- [ ] Run targeted component/runtime tests.
- [ ] Run full web tests: `npm run test`.
- [ ] Run build: `npm run build`.
- [ ] Run `git diff --check`.
- [ ] Record final test counts/commands in `STATUS.md`.
- [ ] Create `.DONE` only after passing.

## Completion Criteria

- [ ] Runtime tests materially expand coverage beyond TP-016 baseline.
- [ ] Crash-regression configuration is test-protected.
- [ ] Targeted tests, full tests, build, and diff-check pass.

## Do NOT

- Do not add Playwright/browser/e2e scope here.
- Do not weaken existing tests.
- Do not commit unrelated dependency churn.

---

## Amendments
