# TP-012: Phase 32 Review Widgets — Status

**Current Step:** Step 0: Preflight
**Status:** 🟡 In Progress
**Last Updated:** 2026-05-19
**Review Level:** 2
**Review Counter:** 0
**Iteration:** 1
**Size:** M

---

### Step 0: Preflight
**Status:** 🟨 In Progress

- [x] Required docs/task files exist
- [x] Current inspector, selection, scene metadata, template, and layout/tidy behavior understood
- [x] Excalidraw sticky/text/shape primitives understood

---

### Step 1: Design review widgets and metadata
**Status:** ⬜ Not Started

- [ ] Review metadata schema for comments, annotations, votes/priority, sticky categories, and section widgets defined
- [ ] UI controls for sticky notes, section widgets, selected-object comments/annotations, and votes/priority defined
- [ ] Deterministic sticky clustering rules for decisions, risks, actions, themes, and open questions defined
- [ ] Preservation rules through save/load, layout/tidy, templates, and evidence workflows defined
- [ ] Risks/approach recorded in this STATUS.md
- [ ] Targeted baseline tests run before changes

---

### Step 2: Implement comments, annotations, stickies, and votes
**Status:** ⬜ Not Started

- [ ] User can add comments to selected canvas objects
- [ ] User can add annotations to selected canvas objects
- [ ] User can add sticky notes
- [ ] User can vote or prioritize objects/stickies
- [ ] Review metadata persists in scene JSON and survives existing operations

---

### Step 3: Implement clustering and section widgets
**Status:** ⬜ Not Started

- [ ] Deterministic/local sticky clustering groups stickies into decisions, risks, actions, themes, and open questions
- [ ] Section widgets exist for Agenda, Decisions, Risks, Action Items, Open Questions, and Parking Lot
- [ ] Section widgets persist and remain editable
- [ ] Existing layout/tidy/connectors/templates preserve review metadata

---

### Step 4: Testing and QA
**Status:** ⬜ Not Started

- [ ] FULL web test suite passing: `npm run test` from `apps/web`
- [ ] Web build passing: `npm run build` from `apps/web`
- [ ] Backend check passing: `python manage.py check` from `apps/api`
- [ ] Targeted backend tests run if backend code changed
- [ ] QA validates comments, annotations, stickies, clustering, votes/priority, section widgets, persistence, and regressions
- [ ] Evidence saved under `.planning/phases/32-review-widgets/artifacts/`

---

### Step 5: Documentation and delivery
**Status:** ⬜ Not Started

- [ ] `32-VERIFICATION.md` created
- [ ] `REQUIREMENTS.md` updated only for verified requirements
- [ ] `ROADMAP.md` updated only if Phase 32 verified
- [ ] `STATE.md` current/next phase updated
- [ ] `.DONE` only after all complete

---

## Reviews

| # | Type | Step | Verdict | File |
|---|------|------|---------|------|

---

## Discoveries

- Phase 32 starts after TP-011 Phase 31 completion. Canvas operations should preserve metadata and avoid deleting user content.

| 2026-05-19 19:06 | Task started | Runtime V2 lane-runner execution |
| 2026-05-19 19:06 | Step 0 started | Preflight |