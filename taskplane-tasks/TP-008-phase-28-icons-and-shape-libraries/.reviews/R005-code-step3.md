## Code Review: Step 3: Implement AI semantic icon support and persistence/export

### Verdict: APPROVE

### Summary
Implementation satisfies Step 3 outcomes. AI scene converter now accepts `library_icon`, maps known semantic names through bounded catalog, emits warnings plus safe labeled fallback for misses, and added persistence/export regression tests cover library customData through hydrate/export paths. No configured static typecheck/lint/format-check commands found; targeted canvas tests passed: `cd apps/web && npm run test -- src/canvas/aiSceneToCanvas.test.ts src/canvas/CanvasEngineHost.test.tsx`.

### Issues Found
None.

### Pattern Violations
- None.

### Test Gaps
- None blocking. Mixed scene preservation is covered for manual/Mermaid/AI/files, and library hydrate/export has direct regressions.

### Suggestions
- Future hardening: assert all three generated library sub-elements carry AI/library customData, not only one matching element.
