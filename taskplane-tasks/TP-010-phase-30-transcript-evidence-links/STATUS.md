# TP-010: Phase 30 Transcript Evidence Links — Status

**Current Step:** Not Started
**Status:** 🔵 Ready for Execution
**Last Updated:** 2026-05-19
**Review Level:** 2
**Review Counter:** 0
**Iteration:** 0
**Size:** M

---

### Step 0: Preflight
**Status:** ⬜ Not Started

- [ ] Required docs/task files exist
- [ ] Current canvas scene object schema and selection state understood
- [ ] Phase 29 canvas artifact generation and bounded context flow understood
- [ ] Current transcript/meeting context UI affordances understood

---

### Step 1: Design evidence/ref + regeneration flow
**Status:** ⬜ Not Started

- [ ] Evidence ref schema for scene objects and scene metadata defined
- [ ] Generated-object evidence attachment path from Phase 29 bounded context defined
- [ ] Selected-object evidence UI and missing-evidence warning behavior defined
- [ ] Evidence jump/highlight behavior using existing UI patterns defined
- [ ] Bounded deterministic selected object/region regeneration flow defined
- [ ] Risks/approach recorded in this STATUS.md
- [ ] Targeted baseline tests run before changes

---

### Step 2: Implement evidence refs and selected-object UI
**Status:** ⬜ Not Started

- [ ] Generated AI/canvas artifact objects store evidence refs where source context exists
- [ ] Scene serialization/persistence preserves evidence refs
- [ ] Selecting an object shows evidence/source refs in canvas side panel
- [ ] Evidence links jump/highlight source where supported
- [ ] Generated objects lacking evidence show visible warning

---

### Step 3: Implement bounded regeneration using linked context
**Status:** ⬜ Not Started

- [ ] Selected object/region regeneration uses linked evidence/context
- [ ] Regeneration keeps safe canvas schema and existing editable behavior
- [ ] Missing/invalid context degrades honestly with visible error/warning
- [ ] Existing Phase 29 canvas artifact flow remains intact

---

### Step 4: Testing and QA
**Status:** ⬜ Not Started

- [ ] FULL web test suite passing: `npm run test` from `apps/web`
- [ ] Web build passing: `npm run build` from `apps/web`
- [ ] Backend check passing: `python manage.py check` from `apps/api`
- [ ] Targeted backend tests run if backend code changed
- [ ] QA validates evidence refs, selected panel, missing-evidence warning, evidence navigation, regeneration, and existing canvas artifact flow
- [ ] Evidence saved under `.planning/phases/30-transcript-evidence-links/artifacts/`

---

### Step 5: Documentation and delivery
**Status:** ⬜ Not Started

- [ ] `30-VERIFICATION.md` created
- [ ] `REQUIREMENTS.md` updated only for verified requirements
- [ ] `ROADMAP.md` updated only if Phase 30 verified
- [ ] `STATE.md` current/next phase updated
- [ ] `.DONE` only after all complete

---

## Reviews

| # | Type | Step | Verdict | File |
|---|------|------|---------|------|

---

## Discoveries

- Phase 30 starts after TP-009 Phase 29 completion. Generated canvas artifacts can already use bounded transcript context and open editable scenes.
