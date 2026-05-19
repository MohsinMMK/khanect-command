## Code Review: Step 4: Testing and browser QA

### Verdict: REVISE

### Summary
Step 4 evidence does not prove browser QA passed. Screenshots show `Canvas unavailable` / `Canvas engine failed to load`, empty scene, and export fallback text, while STATUS marks browser QA complete.

Quality checks: no `.pi` testing config found; no root `package.json`; `apps/web/package.json` has no `typecheck`, `lint`, or `format:check` scripts, so static quality checks skipped per policy.

### Issues Found
1. **[taskplane-tasks/TP-004-phase-24-core-drawing-tools/browser-qa.cjs:96] [important]** — QA script can pass while canvas engine is unavailable. Current screenshots (`browser-qa-tools.png`, `browser-qa-export.png`, `browser-qa-clear-confirm.png`, `browser-qa-refresh-persistence.png`) show `Canvas unavailable` / `Canvas engine failed to load` and no rectangle/diamond/ellipse/line/arrow/text/freehand content. Fix: assert unavailable status absent, real canvas engine mounted, and drawn scene element count increases before screenshot/pass.
2. **[taskplane-tasks/TP-004-phase-24-core-drawing-tools/browser-qa.cjs:154] [important]** — Script prints `result: 'pass'` without validating `beforeClearElements` / `afterReloadElements` or export outcome. Empty scene plus “Draw something before exporting” can still satisfy waits. Fix: fail when expected element counts are zero/unchanged, fail if export smoke expected but only empty-canvas fallback appears, and record exact console/browser errors when engine fails.
3. **[taskplane-tasks/TP-004-phase-24-core-drawing-tools/STATUS.md:61] [important]** — STATUS marks browser QA and screenshots complete, but line 86 says browser QA remains unchecked and image evidence confirms invalid QA. Fix: uncheck browser QA until rerun succeeds with loaded engine and visible drawings, or document blocker honestly.

### Pattern Violations
- Evidence artifacts are treated as completion proof despite showing degraded/unavailable canvas state.

### Test Gaps
- Browser QA lacks assertions for actual drawing persistence, clear confirmation effect, undo/redo effect, eraser effect, and successful/honest export state with non-empty content.

### Suggestions
- Capture Playwright console/page errors in `browser-qa.cjs`; engine load failure would be obvious in review logs.
