# TP-016: Canvas Engine and Parity Gap Fix — Status

**Current Step:** Step 0: Reproduce, capture, and isolate root cause
**Status:** ⬜ Not Started
**Last Updated:** 2026-05-21
**Review Level:** 3
**Review Counter:** 0
**Iteration:** 0
**Size:** L

---

### Step 0: Reproduce, capture, and isolate root cause
**Status:** ⬜ Not Started

- [ ] TP-015 STATUS/artifacts read
- [ ] Failing screenshot/console captured under this task artifacts
- [ ] React maximum update depth stack/details captured
- [ ] `CanvasEngineHost` inspected for unstable props/effects and Excalidraw UI usage
- [ ] Targeted baseline tests run and recorded

---

### Step 1: Design crash fix with review
**Status:** ⬜ Not Started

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

---

## Blockers

_None yet._
