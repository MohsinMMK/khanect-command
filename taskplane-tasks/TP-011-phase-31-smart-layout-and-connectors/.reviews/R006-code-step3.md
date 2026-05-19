## Code Review: Step 3: Implement connectors and templates

### Verdict: REVISE

### Summary
Template catalog/insertion mostly lands required starters, and targeted tests plus `npm run build` pass. Blocking gap remains in connector semantics: inserted arrows have one-way binding metadata only, and layout movement can drift connectors instead of recalculating endpoint geometry.

Quality checks: no `.pi` testing commands or `typecheck`/`lint`/`format:check` scripts found. Extra verification run: `cd apps/web && npm run build` passed; targeted Vitest files passed.

### Issues Found
1. **[apps/web/src/canvas/canvasTemplates.ts:169, apps/web/src/canvas/canvasTemplates.ts:223] [important]** — Template shapes keep `boundElements: null` while arrows only set `startBinding`/`endBinding`. Excalidraw binding model stores reverse refs on bindable shapes (`boundElements: [{ id: arrowId, type: "arrow" }]`); without them, moving shape in editor may not update attached arrow. Fix: when building each connector, add arrow id to both endpoint shapes' `boundElements` while preserving any existing bound text/arrow refs, and add regression test that inserted shapes reference attached arrows.
2. **[apps/web/src/canvas/smartLayout.ts:241] [important]** — `moveConnector` matches every moved generated shape because `movedShapeIds` contains all generated shape ids, so each template connector gets average delta from whole diagram. It also only moves arrow `x/y`, leaving `width`, `height`, and `points` based on old endpoints when source/target move by different deltas. Result: template connectors can visibly detach after auto-layout/tidy. Fix: resolve connector endpoint plans by `from`/`to` keys (or `startBinding`/`endBinding` ids), recompute start/end centers after planned moves, and update `x/y/width/height/points` consistently.

### Pattern Violations
- None beyond connector schema inconsistency above.

### Test Gaps
- Missing regression that template arrow bindings are bidirectional (`startBinding`/`endBinding` plus endpoint `boundElements`).
- Missing regression that running layout/tidy after template insertion keeps arrows connected to moved endpoint shapes.

### Suggestions
- Use non-time-only ids (`crypto.randomUUID` or monotonic counter suffix) to avoid duplicate template ids from rapid repeated insertion in same millisecond.
