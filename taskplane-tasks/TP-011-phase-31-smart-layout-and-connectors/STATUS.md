# TP-011: Phase 31 Smart Layout and Connectors — Status

**Current Step:** Step 1: Design layout, tidy, connector, and template behavior
**Status:** 🟡 In Progress
**Last Updated:** 2026-05-19
**Review Level:** 2
**Review Counter:** 0
**Iteration:** 1
**Size:** M

---

### Step 0: Preflight
**Status:** ✅ Complete

- [x] Required docs/task files exist
- [x] Current canvas scene schema/layout operations understood
- [x] Excalidraw arrow/binding behavior understood
- [x] Library/template and evidence metadata behavior understood

---

### Step 1: Design layout, tidy, connector, and template behavior
**Status:** 🟨 In Progress

- [ ] Left-to-right and top-down deterministic layout algorithm defined
- [ ] Tidy rules for spacing/alignment without deleting content defined
- [ ] Connector attachment strategy using existing Excalidraw binding behavior defined
- [ ] Template catalog/actions for architecture, flowchart, swimlane, roadmap, decision tree, action board defined
- [ ] Metadata/evidence preservation rules defined
- [ ] Risks/approach recorded in this STATUS.md
- [ ] Targeted baseline tests run before changes

---

### Step 2: Implement layout and tidy operations
**Status:** ⬜ Not Started

- [ ] User can run auto-layout left-to-right on generated diagrams
- [ ] User can run auto-layout top-down on generated diagrams
- [ ] User can tidy diagram spacing/alignment without deleting content
- [ ] Manual edits are preserved where possible
- [ ] IDs, evidence refs, source metadata, image/custom metadata survive operations

---

### Step 3: Implement connectors and templates
**Status:** ⬜ Not Started

- [ ] Connectors attach to shapes and remain attached when shapes move where supported
- [ ] Templates exist for architecture, flowchart, swimlane, roadmap, decision tree, and action board
- [ ] Template insertion creates editable objects/connectors and preserves schema safety
- [ ] Phase 28 shape/icon library remains usable

---

### Step 4: Testing and QA
**Status:** ⬜ Not Started

- [ ] FULL web test suite passing: `npm run test` from `apps/web`
- [ ] Web build passing: `npm run build` from `apps/web`
- [ ] Backend check passing: `python manage.py check` from `apps/api`
- [ ] Targeted backend tests run if backend code changed
- [ ] QA validates layout, tidy, connectors, templates, metadata preservation, and existing canvas flows
- [ ] Evidence saved under `.planning/phases/31-smart-layout-and-connectors/artifacts/`

---

### Step 5: Documentation and delivery
**Status:** ⬜ Not Started

- [ ] `31-VERIFICATION.md` created
- [ ] `REQUIREMENTS.md` updated only for verified requirements
- [ ] `ROADMAP.md` updated only if Phase 31 verified
- [ ] `STATE.md` current/next phase updated
- [ ] `.DONE` only after all complete

---

## Reviews

| # | Type | Step | Verdict | File |
|---|------|------|---------|------|

---

## Discoveries

- Phase 31 starts after TP-010 Phase 30 completion. Canvas objects can already preserve evidence refs and source metadata.

| 2026-05-19 18:40 | Task started | Runtime V2 lane-runner execution |
| 2026-05-19 18:40 | Step 0 started | Preflight |