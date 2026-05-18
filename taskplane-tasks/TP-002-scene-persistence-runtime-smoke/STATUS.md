# TP-002: Scene Persistence Runtime Smoke — Status

**Current Step:** Step 1: Reproduce env-backed backend checks
**Status:** 🟡 In Progress
**Last Updated:** 2026-05-18
**Review Level:** 1
**Review Counter:** 0
**Iteration:** 1
**Size:** S

> **Hydration:** Checkboxes represent meaningful outcomes, not individual code changes. Workers expand steps when runtime discoveries warrant it — aim for 2-5 outcome-level items per step, not exhaustive implementation scripts.

---

### Step 0: Preflight
**Status:** ✅ Complete

- [x] Required files and paths exist
- [x] Dependencies satisfied or blocker documented
- [x] Current git status recorded before changes

---

### Step 1: Reproduce env-backed backend checks
**Status:** ⬜ Not Started

- [ ] Run Django check with project venv and record result
- [ ] Run canvas-scene backend tests against environment where database host resolves, or document exact DB blocker
- [ ] If backend tests fail due to product defect, fix minimal backend issue and rerun targeted tests
- [ ] Do not mask env-only failures as product success

---

### Step 2: Run browser smoke for refresh persistence
**Status:** ⬜ Not Started

> ⚠️ Hydrate: Expand with actual app URL, meeting/artifact setup, and evidence artifacts once runtime environment is selected.

- [ ] Open running app in browser with real API/DB backing it
- [ ] Create or choose meeting canvas, draw object, wait for `Scene saved`, refresh, confirm object remains
- [ ] Capture concise evidence in verification report: URL/environment, result, blocker or pass
- [ ] If persistence fails due to product defect, fix minimal frontend/backend issue and rerun smoke

---

### Step 3: Run browser smoke for artifact attach/open
**Status:** ⬜ Not Started

> ⚠️ Hydrate: Expand with actual artifact setup and evidence artifacts once runtime environment is selected.

- [ ] In running app, create or choose artifact for same meeting
- [ ] Click `Attach current canvas scene`, wait for snapshot refresh, then click `Open attached canvas scene`
- [ ] Confirm canvas opens for same meeting and attached-scene action appears honestly
- [ ] If attach/open fails due to product defect, fix minimal UI/API issue and rerun smoke

---

### Step 4: Testing & Verification
**Status:** ⬜ Not Started

- [ ] Frontend targeted tests passing
- [ ] Full frontend tests passing
- [ ] Frontend build passes
- [ ] Backend check passes
- [ ] Backend canvas tests pass when DB environment is available, or exact env blocker recorded
- [ ] All product regressions fixed

---

### Step 5: Documentation & Delivery
**Status:** ⬜ Not Started

- [ ] `.planning/phases/23-scene-persistence/23-VERIFICATION.md` updated with runtime smoke evidence or exact blockers
- [ ] Product vs environment blockers clearly distinguished
- [ ] "Must Update" docs modified
- [ ] "Check If Affected" docs reviewed
- [ ] Discoveries logged

---

## Reviews

| # | Type | Step | Verdict | File |
|---|------|------|---------|------|

---

## Discoveries

| Discovery | Disposition | Location |
|-----------|-------------|----------|

---

## Execution Log

| Timestamp | Action | Outcome |
|-----------|--------|---------|
| 2026-05-18 | Task staged | PROMPT.md and STATUS.md created from Phase 23 verification report |
| 2026-05-18 18:09 | Task started | Runtime V2 lane-runner execution |
| 2026-05-18 18:09 | Step 0 started | Preflight |
| 2026-05-18 | Preflight git status | Before task edits, worktree had modified `taskplane-tasks/TP-002-scene-persistence-runtime-smoke/STATUS.md` only. |

---

## Blockers

- Step 0 dependency check: `apps/api/.venv` missing and `apps/web/node_modules` missing in lane worktree; commands needing project venv/npm deps may require existing external environment or dependency install.

---

## Notes

*Reserved for execution notes*
