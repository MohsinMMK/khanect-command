# Plan Review: Step 3 — Implement toolbar and creation parity

**Verdict:** ❌ Changes requested

## Findings

1. **No Step 3 implementation plan recorded**
   `STATUS.md` only repeats Step 3 checklist. It does not define toolbar layout, button groups, quick-create mapping, export relocation, overlap constraints, or test impact. Cannot approve implementation from checklist alone.

2. **Step 3 must explicitly fix existing toolbar problems**
   Current `CanvasToolbar.tsx` is top-centered, wide, text-heavy, includes destructive `Clear`, and exposes PNG/SVG/Slides/MD on primary toolbar. Prompt wants FigJam/Excalidraw bottom-center compact toolbar and export available but not dominant. Plan must say whether toolbar moves bottom-center, which actions leave primary toolbar, and how destructive actions get contained.

3. **Quick-create parity lacks mapping**
   Step requires visible sticky note, section/frame, connector/arrow, text affordances. Existing callbacks live in workspace: `requestStickyNote`, `requestSectionWidget`, `requestNamedFrame`, `setActiveTool("arrow")`, `setActiveTool("text")`. Plan must map each toolbar affordance to exact existing mechanism and disabled/readiness behavior.

4. **Export control destination unclear**
   Exports already exist in BoardMenu and current toolbar. Plan must keep export reachable without duplicate dominant buttons. Define final destination: compact overflow/menu, BoardMenu frames/export section, or small secondary action.

5. **Overlap/interaction contract missing**
   Current board menu launcher sits top-left, disabled zoom placeholder sits bottom-right, toolbar top-center. Step 3 plan must define z-index/pointer-events, responsive behavior, max width/overflow, and how bottom-center toolbar avoids blocking canvas interactions and later navigation/minimap Step 4.

6. **Prior review contradictions remain unresolved**
   `STATUS.md` history says Step 2 plan/code approved, but review artifacts `R003` and `R004` say changes requested. Current code still shows disabled zoom controls (`KhanectCanvasWorkspace.tsx:488-493`) flagged in R004. Review ledger table remains empty. Do not keep advancing gates while status disagrees with review files.

## Required before implementation

Update `STATUS.md` or add Step 3 plan note with:

- Final toolbar model: bottom-center compact FigJam/Excalidraw-style, grouped primary tools, quick-create, edit, overflow.
- Exact button list, labels/aria labels/tooltips/shortcuts, active-state behavior.
- Mapping for sticky note, section/frame, connector/arrow, text to existing callbacks/tools.
- Export strategy: where PNG/SVG/slides/Markdown live, not dominant on drawing toolbar.
- Destructive action strategy for delete/clear, including confirm behavior and placement.
- Layout constraints: no BoardMenu overlap, no canvas interaction blocking, mobile/overflow behavior, z-index/pointer-events.
- Test plan delta for toolbar presence, quick-create callbacks, export reachability, and no default card regression.
- Status/review ledger cleanup for R003/R004 before marking Step 2 complete.

## Approval condition

Resubmit after actionable Step 3 plan exists and review ledger matches actual verdicts. Current plan not approvable.
