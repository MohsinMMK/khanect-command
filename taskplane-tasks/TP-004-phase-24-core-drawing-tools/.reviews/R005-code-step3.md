## Code Review: Step 3: Export smoke and user guidance

### Verdict: APPROVE

### Summary
Step 3 adds focused regression coverage for export controls/status, clear confirmation, shortcut guidance, and persistence payload shape. Targeted canvas test passes. No configured typecheck/lint/format-check scripts found in `.pi` or `apps/web/package.json`, so static quality checks skipped.

### Issues Found
None.

### Pattern Violations
- None.

### Test Gaps
- None blocking. Export success path remains indirect through prop assertion; browser QA in Step 4 should verify actual PNG/SVG download behavior against Excalidraw.

### Suggestions
- Consider clearing `window.confirm` spy in `afterEach` later if more tests get added; current tests restore it locally and pass.

### Checks Run
- `cd apps/web && npm run test -- KhanectCanvasWorkspace.test.tsx` — passed (11 tests).
