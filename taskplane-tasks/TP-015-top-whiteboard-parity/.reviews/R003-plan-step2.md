# Plan Review: Step 2 — Implement empty-canvas-first layout

**Verdict:** ❌ Changes requested

## Findings

1. **No Step 2 implementation plan recorded**
   `STATUS.md` lists Step 2 checklist only. It does not define files/components to change, state transitions, BoardMenu structure, recovery-state behavior, or callback preservation strategy. Prompt asks to evaluate plan; current Step 2 plan content is missing.

2. **Review gate state remains inconsistent**
   `STATUS.md` history says `Review R001 | plan Step 1: APPROVE` and `Review R002 | code Step 1: APPROVE`, but review files both say `❌ Changes requested`. `## Reviews` table is still empty. Do not proceed with Step 2 until review ledger matches actual artifacts.

3. **Step 1 marked complete despite unresolved reviews**
   Step 1 checklist/discoveries now contain useful design decisions, but approval evidence conflicts. Since Step 2 depends on Step 1 design approval, this must be cleaned before implementation.

4. **Missing callback preservation map**
   Step 2 must preserve template/library/review/frame/export callbacks while moving UI into one side sheet. Plan should name each existing card/control and destination section in `BoardMenu`, plus how current props/callbacks thread through without regressions.

5. **Missing engine fallback implementation detail**
   Status diagnoses Excalidraw runtime failure, but Step 2 plan does not specify exact polished recovery UI behavior, role/aria semantics, retry/reload controls, console/error capture display, or how fallback avoids pretending board is usable.

6. **Missing test impact notes**
   Step 2 changes default `activePanel` and first paint. Plan should identify expected test updates before coding: no starter card by default, BoardMenu opens on demand, recovery state centered, callbacks still invoked.

## Required before implementation

Update `STATUS.md` or add Step 2 plan note with:

- Component/file change list for `KhanectCanvasWorkspace`, panel/menu extraction, header/status, recovery state.
- State contract: `activePanel: null` default, BoardMenu open/close, Escape behavior, inspector untouched for Step 4 unless needed.
- Mapping from existing starter/template/library/review/frame/export UI to one BoardMenu side sheet.
- Callback preservation checklist for each moved action.
- Recovery-state design for Excalidraw failure.
- Test plan delta for Step 2.
- Correct review ledger/history for R001/R002/R003.

## Approval condition

Resubmit after Step 2 plan exists and review status is internally consistent. Current plan cannot be approved because actionable Step 2 implementation detail is absent and prior review state is contradictory.
