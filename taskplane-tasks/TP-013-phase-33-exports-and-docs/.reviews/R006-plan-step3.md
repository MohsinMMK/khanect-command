## Plan Review: Step 3: Implement Markdown export and diagram-as-code sync warnings

### Verdict: APPROVE

### Summary
Step 3 plan aligns with PROMPT and prior approved design. It covers Markdown meeting/canvas content, safe Mermaid render path, visible unsupported-sync warnings, and metadata preservation without overclaiming reverse sync.

### Issues Found
None.

### Missing Items
- None.

### Suggestions
- Keep warning copy explicit: source may be stale after manual canvas edits; reverse sync is unsupported.
- Add targeted tests for Markdown export preserving unknown `customData.khanect` and scene-level `khanect` fields while extracting decisions/actions/evidence.
