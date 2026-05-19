# TP-007: Phase 27 Images in Canvas — Status

**Current Step:** Step 1: Inspect and design image ingestion
**Status:** 🟡 In Progress
**Last Updated:** 2026-05-19
**Review Level:** 2
**Review Counter:** 1
**Iteration:** 1
**Size:** M

---

### Step 0: Preflight
**Status:** ✅ Complete

- [x] Required docs and task files exist
- [x] Phase 24/25/26 verification and current canvas architecture understood
- [x] Current image/file support and export path located

---

### Step 1: Inspect and design image ingestion
**Status:** 🟨 In Progress

- [ ] Current Excalidraw/file APIs and persistence support for files identified
- [ ] Upload, paste, and drag/drop support boundaries decided
- [ ] Validation policy for type, size, and dimensions defined
- [ ] Approach/risks recorded in this STATUS.md
- [ ] Targeted existing canvas tests run before changes
- [ ] R001 baseline/design outputs addressed before implementation: command/result, support matrix, validation policy, API findings, risks

**Step 1 Notes:**
- R001 suggestion: keep Step 1 design-only; avoid implementation until baseline tests and policy decisions are recorded.

---

### Step 2: Implement image ingestion and validation
**Status:** ⬜ Not Started

- [ ] Upload path added for supported image files
- [ ] Paste and/or drag/drop path added where feasible; unsupported cases documented honestly
- [ ] Image type, size, and dimensions validated before storage/render
- [ ] Recoverable validation errors shown without scene corruption

---

### Step 3: Persistence and export behavior
**Status:** ⬜ Not Started

- [ ] Image file metadata linked to scene elements
- [ ] Image elements persist after refresh
- [ ] PNG/SVG export includes images or reports honest unsupported state
- [ ] Manual, Mermaid, and AI generated scene data preserved

---

### Step 4: Testing and QA
**Status:** ⬜ Not Started

- [ ] FULL web test suite passing: `npm run test` from `apps/web`
- [ ] Web build passing: `npm run build` from `apps/web`
- [ ] Backend check passing: `python manage.py check` from `apps/api`
- [ ] Targeted Django tests run if backend upload/storage code changed
- [ ] QA completed for upload/paste/drop support, validation errors, refresh persistence, and export behavior
- [ ] Evidence saved under `.planning/phases/27-images-in-canvas/artifacts/`

---

### Step 5: Documentation and delivery
**Status:** ⬜ Not Started

- [ ] `.planning/phases/27-images-in-canvas/27-VERIFICATION.md` created with command results and QA evidence
- [ ] `.planning/REQUIREMENTS.md` updated only for fully verified requirements
- [ ] `.planning/ROADMAP.md` updated only if Phase 27 fully verified
- [ ] `.planning/STATE.md` updated with accurate current/next phase
- [ ] All steps complete before `.DONE` creation

---

## Reviews

| # | Type | Step | Verdict | File |
|---|------|------|---------|------|

---

## Discoveries

- Phase 27 starts after TP-006 Phase 26 completion. Manual, Mermaid, and AI scene behavior is verified with automated evidence.

| 2026-05-19 09:28 | Task started | Runtime V2 lane-runner execution |
| 2026-05-19 09:28 | Step 0 started | Preflight |
| 2026-05-19 09:29 | Review R001 | plan Step 1: REVISE |
