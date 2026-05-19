## Plan Review: Step 2: Implement layout and tidy operations

### Verdict: REVISE

### Summary
Plan covers deterministic scene transforms and metadata preservation, but Step 2 outcome says user can run LTR/top-down/tidy operations. Current recorded approach says pure helpers before UI wiring; helpers alone would miss user-facing action path.

### Issues Found
1. **[Severity: important]** — Step 2 plan must include wiring layout/tidy operations into canvas UI/command flow, not only pure helpers. Add outcome for reachable controls/actions in existing workspace/toolbar path that apply transformed scene via `replace-scene`/scene update and give safe status/no-op feedback when no generated diagram objects exist.

### Missing Items
- User-facing trigger path for left-to-right, top-down, and tidy operations.
- Plan-level test intent for operation controls invoking transforms and preserving manual/image/custom metadata through UI command path.

### Suggestions
- Keep pure transform helpers separate from React wiring so metadata-preservation tests stay focused and UI tests only verify buttons/actions dispatch expected scene replacement.
