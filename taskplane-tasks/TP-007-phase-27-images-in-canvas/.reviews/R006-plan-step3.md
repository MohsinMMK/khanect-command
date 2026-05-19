## Plan Review: Step 3: Persistence and export behavior

### Verdict: APPROVE

### Summary
Step 3 plan covers required outcomes: image metadata linkage, refresh persistence, export behavior, and regression preservation for manual/Mermaid/AI scenes. Phase plan also includes persistence/export tests and QA, so approach should satisfy PROMPT requirements.

### Issues Found
None.

### Missing Items
- None blocking.

### Suggestions
- When implementing, verify scene replacement paths pass or retain Excalidraw `files`; `replace-scene` currently updates elements/appState, so image files must not be dropped during Mermaid/AI/manual merges.
- Add targeted assertions that export helpers receive `files` containing image `fileId` entries, not only elements.
