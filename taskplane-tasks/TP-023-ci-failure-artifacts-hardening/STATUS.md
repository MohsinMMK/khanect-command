# TP-023: CI Failure Artifacts Hardening — Status

**Status:** 🟡 In Progress
**Iteration:** 1
**Current Step:** Step 0: Preflight
**Last Updated:** 2026-05-21
**Created:** 2026-05-22

---

## Step 0: Preflight

- [x] Confirm working tree status at task start
- [x] Inspect existing workflow and canvas smoke output behavior
- [x] Identify current artifacts/logs/screenshots produced by `npm run test:canvas:e2e`

## Step 1: Plan artifact strategy

- [ ] Decide exact artifact paths to upload
- [ ] Ensure upload happens only on failure
- [ ] Choose retention period
- [ ] Avoid sensitive/large artifact paths
- [ ] Plan review complete

## Step 2: Implement workflow hardening

- [ ] Add failure-only artifact upload step
- [ ] Keep TP-022 command sequence intact
- [ ] Use maintained official actions where possible
- [ ] Add minimal deterministic smoke output only if necessary

## Step 3: Verification

- [ ] `cd apps/web && npm run test`
- [ ] `cd apps/web && npm run test:canvas:e2e`
- [ ] `cd apps/web && npm run build`
- [ ] `git diff --check`
- [ ] Workflow YAML inspected

## Step 4: Delivery

- [ ] Artifact behavior documented
- [ ] Verification evidence recorded
- [ ] `.DONE` created

---

## Reviews

_Pending orchestrator review._

---

## Discoveries

| Date | Item | Notes |
|------|------|-------|
| 2026-05-22 | Step 0 working tree | `git status --short` showed only runtime STATUS.md modification at task start; no source/workflow changes present before implementation. |
| 2026-05-22 | Existing workflow/smoke behavior | `.github/workflows/web-canvas-smoke.yml` runs `npm ci`, `npx playwright install --with-deps chromium`, `npm run test`, `npm run test:canvas:e2e`, then `npm run build` from `apps/web`; smoke script writes deterministic PNG/JSON/log artifacts and exits nonzero on failed assertions. |
| 2026-05-22 | Existing canvas smoke artifacts | `npm run test:canvas:e2e` defaults to `taskplane-tasks/TP-020-canvas-playwright-e2e-smoke/artifacts/` and writes `canvas-e2e-smoke.png`, `canvas-e2e-smoke-result.json`, and `canvas-e2e-console.log`; current artifact dir contained PNG and JSON from prior run. |

---

## Blockers

_None yet._

| 2026-05-21 19:26 | Task started | Runtime V2 lane-runner execution |
| 2026-05-21 19:26 | Step 0 started | Preflight |