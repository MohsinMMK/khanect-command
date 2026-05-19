# Task: TP-011 - Phase 31 Smart Layout and Connectors

**Created:** 2026-05-19
**Size:** M

## Review Level: 2 (Plan and Code)

**Assessment:** Work touches core canvas operations, Excalidraw connector semantics, templates, and preservation of generated/evidence metadata. Requires plan/code review to avoid deleting user content or breaking scene compatibility.
**Score:** 5/8 — Blast radius: 2, Pattern novelty: 1, Security: 0, Reversibility: 2

## Mission

Complete Phase 31: Smart Layout and Connectors. Users should run deterministic auto-layout/tidy operations on generated diagrams, use attached connectors, and choose starter templates while preserving manual edits and metadata.

## Dependencies

- **Task:** TP-010 Phase 30 Transcript Evidence Links complete.
- **External:** No VPS/DNS/proxy/firewall/Caddy/Compose changes.

## Context to Read First

**Tier 2:**
- `taskplane-tasks/CONTEXT.md`

**Tier 3:**
- `.planning/REQUIREMENTS.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `.planning/phases/31-smart-layout-and-connectors/31-CONTEXT.md`
- `.planning/phases/31-smart-layout-and-connectors/31-01-PLAN.md`
- `.planning/phases/30-transcript-evidence-links/30-VERIFICATION.md`
- `.planning/phases/28-icons-and-shape-libraries/28-VERIFICATION.md`

## Environment

- **Workspace:** primarily `apps/web`; backend only if persistence/API changes are needed.
- **Services required:** Local test/build tooling. No live external provider required.

## File Scope

- `apps/web/src/canvas/**/*`
- `apps/web/src/components/**/*Canvas*`
- `apps/web/src/**/*.test.*`
- `apps/api/core/**/*canvas*` only if backend schema/API changes required
- `apps/api/core/tests/**/*` only if backend code changes
- `.planning/phases/31-smart-layout-and-connectors/*`
- `.planning/phases/31-smart-layout-and-connectors/artifacts/*`
- `.planning/REQUIREMENTS.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `taskplane-tasks/TP-011-phase-31-smart-layout-and-connectors/*`

## Steps

### Step 0: Preflight
- [ ] Required docs/task files exist.
- [ ] Current canvas scene schema/layout operations understood.
- [ ] Excalidraw arrow/binding behavior understood.
- [ ] Library/template and evidence metadata behavior understood.

### Step 1: Design layout, tidy, connector, and template behavior

**Plan-review checkpoint**

- [ ] Define left-to-right and top-down deterministic layout algorithm.
- [ ] Define tidy rules for spacing/alignment without deleting content.
- [ ] Define connector attachment strategy using existing Excalidraw binding behavior where possible.
- [ ] Define template catalog/actions for architecture, flowchart, swimlane, roadmap, decision tree, action board.
- [ ] Define metadata/evidence preservation rules.
- [ ] Record risks/approach in `STATUS.md`.
- [ ] Run targeted baseline tests before changes.

### Step 2: Implement layout and tidy operations
- [ ] User can run auto-layout left-to-right on generated diagrams.
- [ ] User can run auto-layout top-down on generated diagrams.
- [ ] User can tidy diagram spacing/alignment without deleting content.
- [ ] Manual edits are preserved where possible.
- [ ] IDs, evidence refs, source metadata, image/custom metadata survive operations.

### Step 3: Implement connectors and templates
- [ ] Connectors attach to shapes and remain attached when shapes move where supported.
- [ ] Templates exist for architecture, flowchart, swimlane, roadmap, decision tree, and action board.
- [ ] Template insertion creates editable objects/connectors and preserves schema safety.
- [ ] Phase 28 shape/icon library remains usable.

### Step 4: Testing and QA
- [ ] Run FULL web test suite: `npm run test` from `apps/web`.
- [ ] Run web build: `npm run build` from `apps/web`.
- [ ] Run backend check: `python manage.py check` from `apps/api`.
- [ ] Run targeted backend tests if backend code changed.
- [ ] QA validates layout, tidy, connectors, templates, metadata preservation, and existing canvas flows.
- [ ] Evidence saved under `.planning/phases/31-smart-layout-and-connectors/artifacts/`.

### Step 5: Documentation and delivery

**Code review checkpoint**

- [ ] Create `.planning/phases/31-smart-layout-and-connectors/31-VERIFICATION.md`.
- [ ] Update `.planning/REQUIREMENTS.md` only for verified requirements.
- [ ] Update `.planning/ROADMAP.md` only if Phase 31 verified.
- [ ] Update `.planning/STATE.md` current/next phase.
- [ ] `.DONE` only after all complete.

## Completion Criteria

- [ ] Auto-layout left-to-right and top-down work.
- [ ] Tidy improves spacing/alignment without deleting content.
- [ ] Connectors attach and remain attached where supported.
- [ ] Required templates exist and insert editable diagrams.
- [ ] Metadata/evidence preserved.
- [ ] Tests/build/checks pass or blocker explicit.
- [ ] Verification doc complete.

## Do NOT

- Do not make infra changes.
- Do not require live external provider.
- Do not implement Phase 32+ scope.
- Do not mark requirements complete unless verified.
- Do not delete user content during layout/tidy.

---

## Amendments
