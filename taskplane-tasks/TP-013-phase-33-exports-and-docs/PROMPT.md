# Task: TP-013 - Phase 33 Exports and Docs

**Created:** 2026-05-20
**Size:** M

## Review Level: 2 (Plan and Code)

**Assessment:** Work touches export UX, scene metadata, file/download behavior, and final v1.3 requirement completion. Needs plan/code review to ensure exports are honest and existing flows remain intact.
**Score:** 5/8 — Blast radius: 2, Pattern novelty: 1, Security: 0, Reversibility: 2

## Mission

Complete Phase 33: Exports and Docs. Canvas should support named frames, frame/slides export, PNG/SVG export, technical Markdown export with meeting context, and Mermaid/source sync warnings.

## Dependencies

- **Task:** TP-012 Phase 32 Review Widgets complete.
- **External:** No VPS/DNS/proxy/firewall/Caddy/Compose changes. No git push/release.

## Context to Read First

**Tier 2:**
- `taskplane-tasks/CONTEXT.md`

**Tier 3:**
- `.planning/REQUIREMENTS.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `.planning/phases/33-exports-and-docs/33-CONTEXT.md`
- `.planning/phases/33-exports-and-docs/33-01-PLAN.md`
- `.planning/phases/32-review-widgets/32-VERIFICATION.md`
- `.planning/phases/31-smart-layout-and-connectors/31-VERIFICATION.md`
- `.planning/phases/30-transcript-evidence-links/30-VERIFICATION.md`

## Environment

- **Workspace:** primarily `apps/web`; backend only if persistence/API changes are needed.
- **Services required:** Local test/build tooling. No external SaaS/provider required.

## File Scope

- `apps/web/src/canvas/**/*`
- `apps/web/src/components/**/*Canvas*`
- `apps/web/src/**/*.test.*`
- `apps/api/core/**/*canvas*` only if backend schema/API changes required
- `apps/api/core/tests/**/*` only if backend code changes
- `.planning/phases/33-exports-and-docs/*`
- `.planning/phases/33-exports-and-docs/artifacts/*`
- `.planning/REQUIREMENTS.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `taskplane-tasks/TP-013-phase-33-exports-and-docs/*`

## Steps

### Step 0: Preflight
- [ ] Required docs/task files exist.
- [ ] Current export/download helpers and Excalidraw export capabilities understood.
- [ ] Current scene metadata for Mermaid/source, evidence, review widgets, and frames candidate understood.
- [ ] Dependency feasibility for PPTX/slides export understood.

### Step 1: Design frames, exports, Markdown, and sync warnings

**Plan-review checkpoint**

- [ ] Define frame metadata schema and named-frame UI controls.
- [ ] Define presentation/slides export strategy and honest PPTX limitation if needed.
- [ ] Define PNG/SVG export strategy.
- [ ] Define Markdown export content: diagram, decisions, action items, sources, evidence, review widgets.
- [ ] Define Mermaid/source sync supported paths and unsupported-warning behavior.
- [ ] Define preservation rules and no-fake-success policy.
- [ ] Record risks/approach in `STATUS.md`.
- [ ] Run targeted baseline tests before changes.

### Step 2: Implement frames and visual exports
- [ ] User can create named frames on canvas.
- [ ] Frame metadata persists in scene JSON.
- [ ] Frames export as presentation/slides deliverable using honest local implementation.
- [ ] Canvas exports to PNG.
- [ ] Canvas exports to SVG.
- [ ] Export failures surface honest errors.

### Step 3: Implement Markdown export and diagram-as-code sync warnings
- [ ] Markdown export includes diagram summary.
- [ ] Markdown export includes decisions, action items, review widgets, and sources/evidence refs.
- [ ] Mermaid/source sync shows supported updates where safe.
- [ ] Unsupported sync cases show visible warning, not silent failure.
- [ ] Existing evidence/review/layout/template metadata preserved.

### Step 4: Testing and QA
- [ ] Run FULL web test suite: `npm run test` from `apps/web`.
- [ ] Run web build: `npm run build` from `apps/web`.
- [ ] Run backend check: `python manage.py check` from `apps/api`.
- [ ] Run targeted backend tests if backend code changed.
- [ ] QA validates named frames, slides export, PNG/SVG, Markdown, sync warnings, persistence, and regressions.
- [ ] Evidence saved under `.planning/phases/33-exports-and-docs/artifacts/`.

### Step 5: Documentation and delivery

**Code review checkpoint**

- [ ] Create `.planning/phases/33-exports-and-docs/33-VERIFICATION.md`.
- [ ] Update `.planning/REQUIREMENTS.md` only for verified requirements.
- [ ] Update `.planning/ROADMAP.md` only if Phase 33 verified.
- [ ] Update `.planning/STATE.md` current/next phase and v1.3 milestone readiness.
- [ ] `.DONE` only after all complete.

## Completion Criteria

- [ ] Named frames work and persist.
- [ ] Frames/slides export is implemented honestly.
- [ ] PNG/SVG export works.
- [ ] Markdown export includes required meeting/canvas context.
- [ ] Mermaid/source sync warnings are honest.
- [ ] Tests/build/checks pass or blocker explicit.
- [ ] Verification doc complete.

## Do NOT

- Do not make infra changes.
- Do not require external provider/SaaS.
- Do not fake PPTX/export success if dependency support is missing.
- Do not mark requirements complete unless verified.
- Do not push, release, or deploy.

---

## Amendments
