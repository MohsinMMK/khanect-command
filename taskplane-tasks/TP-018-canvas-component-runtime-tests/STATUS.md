# TP-018: Canvas Component Runtime Tests — Status

**Current Step:** Step 0: Baseline and gap list
**Status:** 🟡 In Progress
**Last Updated:** 2026-05-21
**Review Level:** 2
**Review Counter:** 0
**Iteration:** 1
**Size:** M

---

### Step 0: Baseline and gap list
**Status:** ✅ Complete

- [x] Required files and TP-016 evidence read
- [x] Existing canvas component tests run
- [x] Existing coverage inventoried and uncovered gaps recorded

---

### Step 1: Plan focused runtime coverage
**Status:** ⬜ Not Started

- [ ] Uncovered engine runtime tests defined
- [ ] Uncovered toolbar/inspector coverage defined
- [ ] npm script need decided
- [ ] Plan/risks recorded

---

### Step 2: Implement CanvasEngineHost runtime tests
**Status:** ⬜ Not Started

- [ ] Step 0 uncovered runtime tests added
- [ ] Existing crash-regression and dedupe coverage verified, not duplicated
- [ ] Active tool, delete/clear, zoom/fit, or export-gap tests added where uncovered
- [ ] Error/empty export tests added where feasible

---

### Step 3: Implement toolbar/inspector component tests
**Status:** ⬜ Not Started

- [ ] Toolbar accessibility/active/quick-create/export tests added
- [ ] Inspector collapsed/default/selection tests added where feasible
- [ ] Role/text queries used where possible

---

### Step 4: Verification and delivery
**Status:** ⬜ Not Started

- [ ] Targeted component/runtime tests run
- [ ] Full web tests run
- [ ] Web build run
- [ ] `git diff --check` run
- [ ] Final counts/commands recorded
- [ ] `.DONE` created after passing

---

## Reviews

| # | Type | Step | Verdict | File |
|---|------|------|---------|------|

---

## Discoveries

| Date | Item | Notes |
|------|------|-------|
| 2026-05-21 | Task created | Split from failed TP-017 to keep component/runtime test expansion narrow. |
| 2026-05-21 | Step 0 baseline files | Read TP-016 evidence plus CanvasEngineHost, existing host tests, toolbar, inspector, canvas types, web package scripts, and task context. |
| 2026-05-21 | Step 0 baseline tests | After `cd apps/web && npm ci` (node_modules absent), `npm run test -- src/canvas/CanvasEngineHost.test.tsx src/canvas/KhanectCanvasWorkspace.test.tsx` passed: 2 files, 43 tests. Focused host file passed: 9 tests. |
| 2026-05-21 | Step 0 existing host coverage | `CanvasEngineHost.test.tsx` already covers ready status, scene/selection dedupe, initial scene/file normalization, replace-scene file preservation, library element reload, default Excalidraw chrome suppression, PNG export with library elements/files, and SVG export with files. |
| 2026-05-21 | Step 0 uncovered gaps | Uncovered engine gaps: active-tool mapping/setActiveTool, view-mode edit suppression, clear and delete-selected command branches, delete empty-selection toast, zoom-fit/zoom in/out/reset navigation, empty export unavailable status, export error status. No dedicated CanvasToolbar or CanvasInspector component tests exist. |

---

## Blockers

_None yet._

| 2026-05-21 10:15 | Task started | Runtime V2 lane-runner execution |
| 2026-05-21 10:15 | Step 0 started | Baseline and gap list |