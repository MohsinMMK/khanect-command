# TP-020: Canvas Playwright E2E Smoke — Status

**Current Step:** Step 1: Plan deterministic E2E smoke
**Status:** 🟡 In Progress
**Last Updated:** 2026-05-21
**Review Level:** 3
**Review Counter:** 1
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

- [x] Mocked auth/API or prerequisite strategy defined
- [x] Server lifecycle defined
- [x] Artifact paths and CI behavior defined
- [x] Dependency choice defined
- [x] Selectors/assertions and flake controls defined
- [x] Plan/risks recorded
- [ ] R001 exact auth/API mock responses specified
- [ ] R001 browser install/system browser failure strategy specified
- [ ] R001 object creation selectors and JSON fields specified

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
| R001 | plan | Step 1 | REVISE | `.reviews/R001-plan-step1.md` |

---

## Discoveries

| Date | Item | Notes |
|------|------|-------|
| 2026-05-21 | Task created | Split from failed TP-017 to isolate Playwright/browser e2e smoke. |
| 2026-05-21 | Step 0 runner choice | Use a committed Node script with the `playwright` package instead of Playwright test runner: repo has Vitest only, no Playwright config, and smoke needs explicit Vite lifecycle plus screenshot/JSON artifact control. |
| 2026-05-21 | Step 0 local run | No committed browser smoke script exists yet. Local `apps/web/node_modules` is missing, so targeted Vitest baseline attempt failed with `sh: vitest: command not found`; dependency install is prerequisite before verification. |
| 2026-05-21 | Step 0 baseline prerequisites | TP-016 final browser QA proved ready canvas at `http://127.0.0.1:5174/#/canvas` with creation/menu/inspector checks, but evidence came from task artifact script, not committed web script. Current web scripts are dev/build/test/phase12/preview only. |
| 2026-05-21 | Step 1 auth/API plan | Smoke will run against local Vite and mock browser network for `/api/*` with empty deterministic JSON/health responses. Canvas route uses client UI only; no real credentials or backend required. |
| 2026-05-21 | Step 1 server lifecycle plan | Node smoke script will spawn `npm run dev -- --host 127.0.0.1 --port 5174 --strictPort`, wait for HTTP ready, then terminate child process in `finally`. Optional `CANVAS_E2E_BASE_URL` will allow using existing server without spawning. |
| 2026-05-21 | Step 1 artifact/CI plan | Default artifacts go under `taskplane-tasks/TP-020-canvas-playwright-e2e-smoke/artifacts/`: screenshot PNG, JSON result, console log. Script creates dir, exits nonzero on failed assertion, and records paths for CI/local reuse. |
| 2026-05-21 | Step 1 dependency plan | Add `playwright` as web devDependency and lockfile entry. Do not add browser binaries to git. Use package API from a Node script; avoid `@playwright/test` config until broader E2E suite exists. |
| 2026-05-21 | Step 1 assertions/flake plan | Use reliable roles/labels plus `data-canvas-status=ready`; assert absent paused/unavailable text and max-depth console; click visible `Add sticky note`; verify minimap/object count or sticky text; open Board menu and click Templates/Library/Review; assert inspector placeholder has `Inspector` and `Open` before expansion. Timeouts bounded with status waits. |
| 2026-05-21 | Step 1 risks | Risk: Playwright browsers may be absent locally; mitigation is clear script failure/help and no committed binaries. Risk: Vite strict port conflict; mitigation is `CANVAS_E2E_BASE_URL`. Risk: Excalidraw async rendering; mitigation is status locator waits and user-visible toolbar path. |
| 2026-05-21 | R001 suggestions | Use fixed large viewport, explicit `/#/canvas`, max-depth/page-error console filtering, and JSON fields for pass/fail/timings/URL/status/object counts/console errors/screenshot. |

---

## Blockers

_None yet._

| 2026-05-21 12:55 | Task started | Runtime V2 lane-runner execution |
| 2026-05-21 12:55 | Step 0 started | Baseline browser proof review |
| 2026-05-21 | Step 0 complete | Baseline artifacts/scripts/prerequisites recorded |
| 2026-05-21 12:59 | Review R001 | plan Step 1: UNKNOWN |
