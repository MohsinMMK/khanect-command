## Code Review: Step 2: Implement AI scene validation and conversion

### Verdict: REVISE

### Summary
Implementation adds AI scene converter, UI entry point, safe parse errors, merge behavior, and targeted tests. Build and targeted Vitest pass. Blocking gaps remain in schema safety: line/arrow dimensions are unbounded, and duplicate AI ids can produce duplicate Excalidraw element ids.

### Issues Found
1. **[apps/web/src/canvas/aiSceneToCanvas.ts:94] [important]** — Line/arrow `width` and `height` use `finiteNumber` only, while shape/text sizes use `boundedSize`. This violates bounded AI scene requirement and allows huge or negative vectors into persisted canvas JSON. Fix: bound line/arrow dimensions too, with sensible signed range if negative direction is needed (example: `Math.abs(value) <= MAX_SIZE`) and reject unsafe values.
2. **[apps/web/src/canvas/aiSceneToCanvas.ts:73] [important]** — AI element ids are normalized independently, but duplicates are not rejected or disambiguated. Two inputs with same/missing-equivalent id can generate duplicate Excalidraw ids such as `khanect-ai-task`, corrupting selection/editing/persistence expectations. Fix: track normalized ids during validation and either reject duplicates with recoverable error or append stable index suffixes.

### Pattern Violations
- None beyond blocking validation gaps above.

### Test Gaps
- Missing tests for duplicate AI ids and out-of-range/negative line-arrow dimensions.

### Suggestions
- Quality checks: no configured `typecheck`, `lint`, or `format:check` script found. Ran `cd apps/web && npm run test -- src/canvas/aiSceneToCanvas.test.ts` (pass) and `cd apps/web && npm run build` (pass; Vite chunk-size warning only).
