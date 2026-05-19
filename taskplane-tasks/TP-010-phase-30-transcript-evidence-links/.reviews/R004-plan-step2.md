## Plan Review: Step 2: Implement evidence refs and selected-object UI

### Verdict: APPROVE

### Summary
Step 2 plan aligns with Phase 30 outcomes and Step 1 design. It covers durable evidence refs, backward-compatible persistence, selected-object inspector, supported transcript navigation/highlight, and visible missing-evidence warnings without pulling Step 3 regeneration into scope.

### Issues Found
None.

### Missing Items
- None.

### Suggestions
- Add targeted tests for selection callback/inspector rendering, legacy `sourceSegment` fallback, and unsupported evidence-type navigation wording.
- Keep evidence snippets bounded and avoid duplicating full transcript text in object customData or scene metadata.
