# TP-011: Phase 31 Smart Layout and Connectors — Status

**Current Step:** Step 5: Documentation and delivery
**Status:** ✅ Complete
**Last Updated:** 2026-05-19
**Review Level:** 2
**Review Counter:** 9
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
**Status:** ✅ Complete

- [x] Left-to-right and top-down deterministic layout algorithm defined
- [x] Tidy rules for spacing/alignment without deleting content defined
- [x] Connector attachment strategy using existing Excalidraw binding behavior defined
- [x] Template catalog/actions for architecture, flowchart, swimlane, roadmap, decision tree, action board defined
- [x] Metadata/evidence preservation rules defined
- [x] Risks/approach recorded in this STATUS.md
- [x] Targeted baseline tests run before changes

---

### Step 2: Implement layout and tidy operations
**Status:** ✅ Complete

- [x] User-facing layout/tidy controls are wired through workspace command flow with safe status/no-op feedback
- [x] User can run auto-layout left-to-right on generated diagrams
- [x] User can run auto-layout top-down on generated diagrams
- [x] User can tidy diagram spacing/alignment without deleting content
- [x] Manual edits are preserved where possible
- [x] IDs, evidence refs, source metadata, image/custom metadata survive operations

---

### Step 3: Implement connectors and templates
**Status:** ✅ Complete

- [x] Connectors attach to shapes and remain attached when shapes move where supported
- [x] Template endpoint shapes include reverse boundElements arrow refs
- [x] Layout/tidy recomputes connector geometry from endpoint plans instead of drifting arrows
- [x] Templates exist for architecture, flowchart, swimlane, roadmap, decision tree, and action board
- [x] Template insertion creates editable objects/connectors and preserves schema safety
- [x] Phase 28 shape/icon library remains usable

---

### Step 4: Testing and QA
**Status:** ✅ Complete

- [x] FULL web test suite passing: `npm run test` from `apps/web`
- [x] Web build passing: `npm run build` from `apps/web`
- [x] Backend check passing: `python manage.py check` from `apps/api`
- [x] Targeted backend tests run if backend code changed
- [x] QA validates layout, tidy, connectors, templates, metadata preservation, and existing canvas flows
- [x] Evidence saved under `.planning/phases/31-smart-layout-and-connectors/artifacts/`

---

### Step 5: Documentation and delivery
**Status:** ✅ Complete

- [x] `31-VERIFICATION.md` created
- [x] `REQUIREMENTS.md` updated only for verified requirements
- [x] `ROADMAP.md` updated only if Phase 31 verified
- [x] `STATE.md` current/next phase updated
- [x] `.DONE` only after all complete

---

## Reviews

| # | Type | Step | Verdict | File |
|---|------|------|---------|------|

---

## Discoveries

- Phase 31 starts after TP-010 Phase 30 completion. Canvas objects can already preserve evidence refs and source metadata.
- Step 1 approach: add pure scene-operation helpers for generated-object layout/tidy before UI wiring. Left-to-right/top-down sort movable generated shapes by current x/y then assign deterministic grid positions; move matching generated labels by same delta; keep manual/image elements unchanged. Tidy snaps generated objects/labels to grid and minimum spacing without deleting elements. Connectors use Excalidraw-compatible arrow `startBinding`/`endBinding` plus shape `boundElements` metadata where endpoints can be inferred by nearest generated shapes/template definitions. Templates insert editable Excalidraw primitives/connectors for architecture, flowchart, swimlane, roadmap, decision tree, action board via bounded catalog. Preservation rule: clone elements, update only x/y/points/binding/boundElements/version where needed; never strip ids/customData/files/appState/khanect/evidenceRefs/source metadata. Risks: Excalidraw binding schema may be stricter than current JSON shape, so tests should assert metadata compatibility and UI should fail safely if engine ignores bindings.
- Step 2 plan revision: implement pure layout/tidy helpers and wire reachable workspace controls/buttons that call helpers, issue `replace-scene`, schedule save, and show safe no-op status when scene has no generated diagram objects. Add focused tests for helpers plus workspace control path preserving manual/image/custom metadata.

| 2026-05-19 18:40 | Task started | Runtime V2 lane-runner execution |
| 2026-05-19 18:40 | Step 0 started | Preflight |
| 2026-05-19 18:44 | Review R001 | code Step 1: APPROVE |
| 2026-05-19 18:45 | Review R002 | plan Step 2: REVISE |
| 2026-05-19 18:46 | Review R003 | plan Step 2: APPROVE |
| 2026-05-19 18:51 | Review R005 | plan Step 3: APPROVE |
| 2026-05-19 18:56 | Review R006 | code Step 3: REVISE |
| 2026-05-19 18:59 | Review R007 | code Step 3: APPROVE |
| 2026-05-19 19:00 | Review R008 | plan Step 4: APPROVE |
| 2026-05-19 19:02 | Review R009 | code Step 4: APPROVE |

| 2026-05-19 19:03 | Worker iter 1 | done in 1418s, tools: 172 |
| 2026-05-19 19:03 | Task complete | .DONE created |