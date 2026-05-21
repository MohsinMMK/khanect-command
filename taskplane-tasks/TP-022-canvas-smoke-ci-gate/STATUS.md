# TP-022: Canvas Smoke CI Gate — Status

**Current Step:** Step 0: Preflight
**Status:** 🟡 In Progress
**Last Updated:** 2026-05-21
**Review Level:** 1
**Review Counter:** 0
**Iteration:** 1
**Size:** S

> **Hydration:** Checkboxes represent meaningful outcomes, not individual code changes. Workers expand steps when runtime discoveries warrant it — aim for 2-5 outcome-level items per step, not exhaustive implementation scripts.

---

### Step 0: Preflight
**Status:** 🟨 In Progress

- [x] Required files and paths exist
- [x] TP-021 `.DONE` exists
- [x] Existing CI/workflow files inspected, if any

---

### Step 1: Design CI gate
**Status:** ⬜ Not Started

- [ ] Package manager and lockfile strategy detected for `apps/web`
- [ ] New workflow vs existing workflow decision documented
- [ ] Playwright Chromium install planned without committed browser binaries
- [ ] Cache/install strategy planned as simple and deterministic
- [ ] YAML syntax validation approach identified

---

### Step 2: Implement workflow
**Status:** ⬜ Not Started

- [ ] CI workflow added for web tests/build/canvas smoke on pull request and push
- [ ] Dependencies installed from correct app directory with lockfile-safe command where possible
- [ ] Playwright Chromium installed before canvas smoke
- [ ] `npm run test`, `npm run test:canvas:e2e`, and `npm run build` wired
- [ ] Secrets, deploy steps, and remote pushes avoided

---

### Step 3: Testing & Verification
**Status:** ⬜ Not Started

- [ ] FULL web test suite passing
- [ ] Canvas browser smoke passing
- [ ] Web build passing
- [ ] Workflow references correct paths and commands

---

### Step 4: Documentation & Delivery
**Status:** ⬜ Not Started

- [ ] Discoveries logged in `STATUS.md`
- [ ] Final workflow trigger and command sequence documented
- [ ] CI caveats recorded only if future work remains

---

## Reviews

| ID | Step | Type | Result | Notes |
|----|------|------|--------|-------|

---

## Discoveries

| Date | Item | Notes |
|------|------|-------|
| 2026-05-21 | Task created | Follow-up after TP-020/TP-021: canvas Playwright smoke exists and is clean locally; next step is enforcing it in CI. |

---

## Execution Log

| Time | Event | Notes |
|------|-------|-------|
| 2026-05-21 | Task staged | Ready for `/orch taskplane-tasks/TP-022-canvas-smoke-ci-gate/PROMPT.md`. |
| 2026-05-21 18:15 | Task started | Runtime V2 lane-runner execution |
| 2026-05-21 18:15 | Step 0 started | Preflight |

---

## Blockers

_None yet._

---

## Notes

- Expected local commands: `cd apps/web && npm run test`, `cd apps/web && npm run test:canvas:e2e`, `cd apps/web && npm run build`.
- CI should install Playwright Chromium with `npx playwright install chromium` or equivalent before smoke.
