# TP-020: Canvas Playwright E2E Smoke — Status

**Current Step:** Step 1: Plan deterministic E2E smoke
**Status:** 🟡 In Progress
**Last Updated:** 2026-05-21
**Review Level:** 3
**Review Counter:** 0
**Iteration:** 1
**Size:** M

---

### Step 0: Baseline browser proof review
**Status:** ✅ Complete

- [x] TP-016 artifacts and package scripts read
- [x] Playwright runner vs Node script decided
- [x] Current local browser smoke run if available
- [x] Baseline/prerequisites recorded

---

### Step 1: Plan deterministic E2E smoke
**Status:** 🟨 In Progress

- [ ] Mocked auth/API or prerequisite strategy defined
- [ ] Server lifecycle defined
- [ ] Artifact paths and CI behavior defined
- [ ] Dependency choice defined
- [ ] Selectors/assertions and flake controls defined
- [ ] Plan/risks recorded

---

### Step 2: Implement browser smoke
**Status:** ⬜ Not Started

- [ ] Committed Playwright smoke script/test added
- [ ] npm script added
- [ ] Auth/session/API deterministic or documented
- [ ] Required assertions implemented
- [ ] Screenshot + JSON artifact output implemented

---

### Step 3: Verify browser smoke and full quality gates
**Status:** ⬜ Not Started

- [ ] Browser/e2e smoke run
- [ ] Targeted canvas scripts run if available
- [ ] Full web tests run
- [ ] Web build run
- [ ] `git diff --check` run
- [ ] Output/artifact paths recorded

---

### Step 4: Final test/evidence review and delivery
**Status:** ⬜ Not Started

- [ ] Browser artifacts confirm ready usable canvas
- [ ] No secrets/browser binaries committed
- [ ] npm script docs sufficient
- [ ] Remaining gaps recorded
- [ ] `.DONE` created after passing

---

## Reviews

| # | Type | Step | Verdict | File |
|---|------|------|---------|------|

---

## Discoveries

| Date | Item | Notes |
|------|------|-------|
| 2026-05-21 | Task created | Split from failed TP-017 to isolate Playwright/browser e2e smoke. |
| 2026-05-21 | Step 0 runner choice | Use a committed Node script with the `playwright` package instead of Playwright test runner: repo has Vitest only, no Playwright config, and smoke needs explicit Vite lifecycle plus screenshot/JSON artifact control. |
| 2026-05-21 | Step 0 local run | No committed browser smoke script exists yet. Local `apps/web/node_modules` is missing, so targeted Vitest baseline attempt failed with `sh: vitest: command not found`; dependency install is prerequisite before verification. |
| 2026-05-21 | Step 0 baseline prerequisites | TP-016 final browser QA proved ready canvas at `http://127.0.0.1:5174/#/canvas` with creation/menu/inspector checks, but evidence came from task artifact script, not committed web script. Current web scripts are dev/build/test/phase12/preview only. |

---

## Blockers

_None yet._

| 2026-05-21 12:55 | Task started | Runtime V2 lane-runner execution |
| 2026-05-21 12:55 | Step 0 started | Baseline browser proof review |
| 2026-05-21 | Step 0 complete | Baseline artifacts/scripts/prerequisites recorded |