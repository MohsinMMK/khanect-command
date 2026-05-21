# TP-023: CI Failure Artifacts Hardening — Status

**Status:** Pending
**Created:** 2026-05-22

---

## Step 0: Preflight

- [ ] Confirm working tree status at task start
- [ ] Inspect existing workflow and canvas smoke output behavior
- [ ] Identify current artifacts/logs/screenshots produced by `npm run test:canvas:e2e`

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

_None yet._

---

## Blockers

_None yet._
