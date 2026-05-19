## Plan Review: Step 1: Design frames, exports, Markdown, and sync warnings

### Verdict: APPROVE

### Summary
Step 1 revision addresses prior R001 blocker. `TP-013-design.md` now records concrete decisions for frame metadata/UI, honest slides-ready Markdown instead of fake PPTX, PNG/SVG paths, technical Markdown content, sync warnings, preservation rules, risks, and baseline test result.

### Issues Found
None.

### Missing Items
- None.

### Suggestions
- During implementation, keep UI copy explicit that slides export is Markdown/slides-ready, not PPTX.
- Add tests around metadata preservation when frame index and frame elements diverge.
