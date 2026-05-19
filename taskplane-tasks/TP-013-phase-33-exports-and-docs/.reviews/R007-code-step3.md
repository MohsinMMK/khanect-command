## Code Review: Step 3: Implement Markdown export and diagram-as-code sync warnings

### Verdict: APPROVE

### Summary
Implementation meets Step 3 outcomes: Markdown export includes diagram summary, Mermaid/source warning, decisions/actions, review widget signals, and evidence refs; UI shows explicit reverse-sync warning. No configured typecheck/lint/format-check command found in taskplane config or package scripts; targeted canvas tests passed (`cd apps/web && npm run test -- src/canvas/canvasExports.test.ts src/canvas/KhanectCanvasWorkspace.test.tsx`, 36 tests).

### Issues Found
- None.

### Pattern Violations
- None.

### Test Gaps
- None blocking. Coverage includes helper-level Markdown content and workspace export flow with visible sync warning.

### Suggestions
- Consider adding an `aria-label="Export Markdown"`/title to toolbar `MD` button for clearer accessibility; sidebar button already exposes full label.
