## Code Review: Step 2: Implement comments, annotations, stickies, and votes

### Verdict: REVISE

### Summary
Implementation covers selected-object comments/annotations, sticky creation, voting/priority, and JSON metadata preservation. Blocking issue: web build/typecheck fails on new test code, so step cannot pass verification until test typing fixed.

Quality checks: `.pi/taskplane-config.json` absent; no root `package.json`; `apps/web/package.json` has no `typecheck`, `lint`, or `format:check`. Ran targeted test: `cd apps/web && npm run test -- --run src/canvas/reviewWidgets.test.ts` passed. Ran `cd apps/web && npm run build`; failed in `tsc -b`.

### Issues Found
1. **[apps/web/src/canvas/reviewWidgets.test.ts:17,41] [important]** — `npm run build` fails typecheck: `TS7053: Element implicitly has an 'any' type because expression of type '0' can't be used to index type '{}'. Property '0' does not exist on type '{}'.` `CanvasSceneJson` is `Record<string, unknown>`, so `scene.elements` narrows poorly in tests. Fix: cast `withAnnotation.elements` / `scene.elements` to `Record<string, unknown>[]` after asserting array, or add small typed helper like `const elements = withAnnotation.elements as Record<string, unknown>[];` before indexing.

### Pattern Violations
- None found.

### Test Gaps
- No integration/UI test exercises inspector controls against selected canvas elements. Current helper tests cover metadata transforms, but not workspace wiring.

### Suggestions
- Add a regression test for sticky clustering count after one sticky. Current sticky shape and label both carry `kind: "sticky"`, so future clustering may count one visual sticky as two review items.
