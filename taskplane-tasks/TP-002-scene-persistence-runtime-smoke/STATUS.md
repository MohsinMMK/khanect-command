# TP-002: Scene Persistence Runtime Smoke — Status

**Current Step:** Step 2: Run browser smoke for refresh persistence
**Status:** 🟡 In Progress
**Last Updated:** 2026-05-18
**Review Level:** 1
**Review Counter:** 1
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
**Status:** ✅ Complete

- [x] Run Django check with project venv and record result
- [x] Run canvas-scene backend tests against environment where database host resolves, or document exact DB blocker
- [x] If backend tests fail due to product defect, fix minimal backend issue and rerun targeted tests
- [x] Do not mask env-only failures as product success

---

### Step 2: Run browser smoke for refresh persistence
**Status:** 🟨 In Progress

> Hydrated 2026-05-18: Runtime target is local safe stack: Docker Postgres on `localhost:5432`, Django dev API on `http://localhost:8000`, Vite web app on `http://localhost:5173`; smoke meeting/artifact created in local DB only.

- [ ] Start local API/web runtime against Docker Postgres and confirm health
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
| 2026-05-18 | Step 1 Django check | `cd apps/api && set DJANGO_SECRET_KEY=local-dev-not-for-production&& set POSTGRES_HOST=localhost&& set REDIS_URL=redis://localhost:6379/0&& set CELERY_BROKER_URL=redis://localhost:6379/0&& set CELERY_RESULT_BACKEND=redis://localhost:6379/1&& .venv/Scripts/python.exe manage.py check` => `System check identified no issues (0 silenced).` |
| 2026-05-18 | Step 1 backend canvas tests | Local Postgres from `infra/docker/compose.local.yml` healthy on `localhost:5432`; `cd apps/api && DJANGO_SECRET_KEY=local-dev-not-for-production POSTGRES_HOST=localhost POSTGRES_DB=meeting_ai POSTGRES_USER=meeting_ai POSTGRES_PASSWORD=meeting_ai_dev POSTGRES_PORT=5432 REDIS_URL=redis://localhost:6379/0 CELERY_BROKER_URL=redis://localhost:6379/0 CELERY_RESULT_BACKEND=redis://localhost:6379/1 .venv/Scripts/python.exe manage.py test core.tests.test_canvas_scenes` initially ran 5 tests, 4 errors: `django.db.utils.NotSupportedError: FOR UPDATE is not allowed with DISTINCT clause`; fixed CanvasScene patch locking query to avoid workspace `distinct()` and lock only `self`; rerun passed 5/5. |

---

## Blockers

- Step 0 dependency check: `apps/api/.venv` missing and `apps/web/node_modules` missing in lane worktree; commands needing project venv/npm deps may require existing external environment or dependency install.

---

## Notes

*Reserved for execution notes*
| 2026-05-18 18:13 | Review R001 | plan Step 1: APPROVE |
