# Plan Review — Step 4: Implement contextual inspector and visual polish

**Verdict:** ❌ Not approved — Step 4 implementation plan missing, and Step 3 blockers unresolved.

## Findings

### Blocking

1. **No concrete Step 4 plan exists.**
   - `STATUS.md` only lists Step 4 checklist items.
   - No implementation sequence, component ownership, selected/no-selection UI contract, tabs/groups model, responsive behavior, accessibility plan, or test plan recorded.
   - Inspector refactor touches evidence, review, regeneration, selection, and workspace layout. Checklist alone not enough.

2. **Cannot proceed on false Step 3 baseline.**
   - `STATUS.md` marks Step 3 complete and records R005/R006 as approved.
   - `.reviews/R005-plan-step3.md` verdict: `❌ Not approved`.
   - `.reviews/R006-code-step3.md` verdict: `❌ Not approved`.
   - Step 3 code review also reports failing targeted tests, toolbar/launcher overlap, and inaccessible zoom placeholders.
   - Step 4 plan must start by correcting status and resolving or explicitly carrying these blockers.

3. **Inspector launcher behavior currently unclear/broken.**
   - Workspace has `Inspector` button that only calls `setActivePanel(null)`.
   - `CanvasInspector` owns its own `open` state and cannot be opened/closed from workspace.
   - Step 4 plan must define controlled inspector state: external open/collapse toggle, `aria-expanded`/`aria-controls`, focus behavior, and mobile/narrow behavior.

4. **No-selection compact state not specified.**
   - Requirement: no-selection state compact/collapsible.
   - Current inspector opens by default at `lg:w-80`, still renders evidence/review/status sections when nothing selected.
   - Plan must specify exact collapsed/empty UI: rail width, visible summary, selection hint, whether evidence/review controls hide or disable, and how user reopens.

5. **Selected-object grouping/tabs not designed.**
   - Current component mixes evidence, review controls, scene/source/export/status, and future links in one long column.
   - Plan says groups/tabs “where feasible” but does not define feasibility or target labels.
   - Need clear grouping: e.g. `Style`, `Evidence`, `Review`, `Scene` or skip `Style` if current selected element data cannot support edits. Avoid fake style controls.

6. **Existing callbacks/data flows not protected.**
   - Inspector currently supports `onOpenEvidence`, `onRegenerateSelected`, `onAddComment`, `onAddAnnotation`, and `onVotePriority`.
   - Plan must state these remain wired, disabled honestly when no selection, and preserve `regenerationMessage`/evidence warnings.

7. **No accessibility or contrast plan.**
   - Visual polish changes dark dashboard chrome to light whiteboard UI.
   - Plan must include contrast targets, focus-visible states, tab/section keyboard behavior, control labels, live regions for messages, and disabled-state copy.

8. **No regression test plan.**
   - Step 5 owns full verification, but Step 4 plan still needs intended test updates.
   - Add assertions for collapsed/no-selection inspector, selected-object evidence/review controls, external Inspector launcher, preserved callback calls, and accessible tab/group labels.

## Required before approval

Update `STATUS.md` with executable Step 4 plan containing:

- Precondition: fix/record Step 3 review/test/status blockers before Step 4 implementation.
- Implementation order: controlled inspector open state, compact no-selection state, selected-object groups/tabs, visual tokens/classes, accessibility pass, tests.
- Exact workspace/inspector contract: props for `open`, `onOpenChange`, `selectedElements`, launcher wiring, `aria-controls`, focus behavior.
- No-selection UI: collapsed rail/summary, selection hint, hidden vs disabled controls, empty evidence/review copy.
- Selected-object UI: groups/tabs and which current data populates each; no fake style editing if data/edit callbacks missing.
- Preservation list: evidence open, regeneration, comments, annotations, priority votes, save/status sections.
- Responsive behavior: desktop side drawer/rail, narrow overlay or hidden with explicit launcher.
- Accessibility/contrast plan: labels, `aria-selected`/`aria-expanded`, live regions, focus rings, disabled reasons.
- Test plan and known tooling state: targeted inspector/workspace tests plus note current Vitest/test failures if still present.
- Status cleanup: correct R005/R006 outcomes and Step 3 completion before marking Step 4 ready.

## Notes

Direction good: contextual inspector is right next polish target. But current plan is not actionable, and previous step failed review. Fix baseline and write concrete inspector plan first.
