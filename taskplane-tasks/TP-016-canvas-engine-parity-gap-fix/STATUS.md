# TP-016: Canvas Engine and Parity Gap Fix — Status

**Current Step:** Step 1: Design crash fix with review
**Status:** 🟡 In Progress
**Last Updated:** 2026-05-20
**Review Level:** 3
**Review Counter:** 0
**Iteration:** 1
**Size:** L

---

### Step 0: Reproduce, capture, and isolate root cause
**Status:** ✅ Complete

- [x] TP-015 STATUS/artifacts read
- [x] Failing screenshot/console captured under this task artifacts
- [x] React maximum update depth stack/details captured
- [x] `CanvasEngineHost` inspected for unstable props/effects and Excalidraw UI usage
- [x] Targeted baseline tests run and recorded

---

### Step 1: Design crash fix with review
**Status:** 🟨 In Progress

- [ ] Root cause and fix path identified
- [ ] Fallback plan defined
- [ ] Runtime smoke criteria defined
- [ ] Test updates and screenshot plan defined
- [ ] Whitespace cleanup policy defined
- [ ] Plan and risks recorded

---

### Step 2: Implement Excalidraw engine recovery
**Status:** ⬜ Not Started

- [ ] Minimal safe loop fix applied
- [ ] `CanvasEngineHost` reports ready in browser
- [ ] Scene persistence and selection propagation preserved
- [ ] Clear/delete/export/image/zoom-fit commands preserved or limitations explicit
- [ ] Engine ready/recovery tests added/adjusted where feasible

---

### Step 3: Verify drawing and parity interactions
**Status:** ⬜ Not Started

- [ ] Playwright confirms no paused/unavailable recovery content
- [ ] Basic creation path verified
- [ ] Board menu sections verified reachable
- [ ] Inspector collapsed by default verified
- [ ] After screenshot captured

---

### Step 4: Clean artifact quality and final polish
**Status:** ⬜ Not Started

- [ ] `git diff --check` run and issues fixed
- [ ] TP-015 review markdown whitespace cleaned or rationale recorded
- [ ] Whiteboard parity shell remains intact
- [ ] Tests updated for UI text changes if needed

---

### Step 5: Full verification and final review
**Status:** ⬜ Not Started

- [ ] Targeted canvas tests run
- [ ] Full web test suite run
- [ ] Web build run
- [ ] Browser QA artifacts saved
- [ ] Results and remaining gaps recorded
- [ ] `.DONE` created after reviews/tests/browser QA pass

---

## Reviews

| # | Type | Step | Verdict | File |
|---|------|------|---------|------|

---

## Discoveries

| Date | Item | Notes |
|------|------|-------|
| 2026-05-21 | Task created | User asked to fix all remaining gaps with review agents. Critical gap is Excalidraw runtime crash/paused engine from TP-015 browser QA. |
| 2026-05-21 | Step 0 inspection | Baseline browser capture saved under TP-016 artifacts. Console reproduces React maximum update depth inside Excalidraw `DefaultMainMenu`/`LayerUI`. `CanvasEngineHost` passes inline `UIOptions` and default Excalidraw chrome remains mounted despite Khanect toolbar. `initialData` is memoized by `initialScene`; parent passes inline callbacks but crash stack points at Excalidraw menu layer. |
| 2026-05-21 | Step 0 baseline tests | `docker exec khanect-meeting-ai-local-web-1 sh -lc 'cd /app && npm run test -- src/canvas/KhanectCanvasWorkspace.test.tsx src/canvas/CanvasEngineHost.test.tsx'` passed: 2 files, 39 tests. Log: `artifacts/baseline-canvas-tests.log`. |

---

## Blockers

_None yet._

| 2026-05-20 21:33 | Task started | Runtime V2 lane-runner execution |
| 2026-05-20 21:33 | Step 0 started | Reproduce, capture, and isolate root cause |
| 2026-05-21 21:37 | Step 0 complete | Baseline failure, stack, inspection, and targeted tests captured |
| 2026-05-21 21:37 | Step 1 started | Design crash fix with review |