## Code Review: Step 2: Implement AI scene validation and conversion

### Verdict: APPROVE

### Summary
Step 2 fixes prior R003 blockers: line/arrow vectors now have signed bounds, and duplicate normalized AI element ids are rejected with recoverable errors. Converter, merge path, and UI render path meet stated Step 2 outcomes; invalid scenes fail before replace/save. Quality checks passed: `cd apps/web && npm run build` and targeted `npm run test -- src/canvas/aiSceneToCanvas.test.ts`.

### Issues Found
- None.

### Pattern Violations
- None.

### Test Gaps
- None blocking. New tests cover valid conversion, invalid type, max element count, vector bounds, duplicate ids, and manual/Mermaid/AI merge behavior.

### Suggestions
- Consider bounding `x`/`y` coordinates in later hardening so malformed AI can’t place objects far off-canvas, though current finite-number validation satisfies this step’s safe-conversion requirement.
