# Task: TP-019 - Canvas Workspace Integration Tests

**Created:** 2026-05-21
**Size:** M

## Review Level: 2 (Plan and Code)

**Assessment:** Focused integration tests for KhanectCanvasWorkspace UI and persistence flows. Touches workspace tests and possibly tiny accessibility/testability hooks.
**Score:** 4/8 — Blast radius: 1, Pattern novelty: 2, Security: 0, Reversibility: 1

## Mission

Split from failed TP-017: add production-grade workspace integration tests for Khanect Canvas shell and user-facing controls, with no browser/e2e or broad runtime scope.

## Dependencies

- **Task:** TP-018 (Component/runtime canvas tests complete.)

## Context to Read First

**Tier 2:**
- `taskplane-tasks/CONTEXT.md`

**Tier 3:**
- `apps/web/src/canvas/KhanectCanvasWorkspace.tsx`
- `apps/web/src/canvas/KhanectCanvasWorkspace.test.tsx`
- `apps/web/src/canvas/CanvasToolbar.tsx`
- `apps/web/src/canvas/CanvasInspector.tsx`
- `apps/web/src/canvas/canvasTemplates.ts`
- `apps/web/src/canvas/libraryCatalog.ts`
- `apps/web/package.json`

## Environment

- **Workspace:** `apps/web`
- **Services:** none required; use existing mocked persistence/engine patterns.

## File Scope

- `apps/web/src/canvas/KhanectCanvasWorkspace.test.tsx`
- `apps/web/src/canvas/KhanectCanvasWorkspace.tsx` only if tiny accessibility/testability hook needed
- `apps/web/package.json` only if adding focused npm script
- `taskplane-tasks/TP-019-canvas-workspace-integration-tests/*`

## Steps

### Step 0: Baseline and integration gap list
- [ ] Read required files and existing mocked engine/persistence patterns.
- [ ] Run current workspace tests.
- [ ] Inventory already-covered workspace behavior in `KhanectCanvasWorkspace.test.tsx`; existing coverage includes blank shell, board menu, library/templates insertion, toolbar controls, inspector state, and engine commands.
- [ ] Record current test count and only uncovered integration gaps in `STATUS.md`.

### Step 1: Plan workspace integration coverage

**Plan-review checkpoint**

- [ ] Define tests only for uncovered workspace gaps; do not duplicate existing shell, board menu, templates/library, toolbar, inspector, or engine-command coverage.
- [ ] Define any missing tests for default empty canvas, board menu sections, quick actions, insertion/persistence callbacks, or review flows where Step 0 proves a gap.
- [ ] Define accessibility assertions: role-first queries, aria-expanded, Escape close if implemented.
- [ ] Record plan/risks.

### Step 2: Implement default shell and board menu tests
- [ ] Extend default shell and board menu tests only for uncovered behavior from Step 0.
- [ ] Test tabs/sections or close behavior only if existing tests do not already protect them.
- [ ] Add stable selectors only if role/text insufficient.

### Step 3: Implement quick action and insertion tests
- [ ] Extend quick action and insertion tests only for uncovered behavior from Step 0.
- [ ] Cover missing Sticky/Section/Frame, Library/Templates/Review, or persistence callback behavior where existing mocks make it reliable.
- [ ] Do not add duplicate assertions for behavior already covered by existing workspace tests.

### Step 4: Verification and delivery

**Code review checkpoint**

- [ ] Run targeted workspace tests.
- [ ] Run full web tests.
- [ ] Run web build.
- [ ] Run `git diff --check`.
- [ ] Record final counts/commands in `STATUS.md`.
- [ ] Create `.DONE` only after passing.

## Completion Criteria

- [ ] Workspace integration coverage materially expanded.
- [ ] Tests protect default whiteboard parity shell.
- [ ] Board menu and quick actions are covered.
- [ ] Targeted tests, full tests, build, and diff-check pass.

## Do NOT

- Do not add browser/e2e scope here.
- Do not duplicate CanvasEngineHost runtime tests from TP-018.
- Do not weaken existing tests.

---

## Amendments
