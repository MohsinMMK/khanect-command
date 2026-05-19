## Plan Review: Step 1: Inspect and design image ingestion

### Verdict: REVISE

### Summary
Plan covers broad Phase 27 path, but Step 1 plan misses required baseline and design outputs. Before implementation starts, worker needs explicit ingestion boundaries, validation policy, persistence/export API findings, risks recorded in `STATUS.md`, and targeted existing canvas tests run before changes.

### Issues Found
1. **[Severity: important]** — Step 1 requires targeted existing canvas tests before changes, but plan only lists later full verification commands. Add pre-change targeted canvas test command(s) and record result/evidence before implementation.
2. **[Severity: important]** — Validation policy is not defined yet. Step 1 should decide accepted image types, max file size, max dimensions/pixels, corrupt/unloadable image handling, and user-facing error behavior before coding.
3. **[Severity: important]** — Approach/risks are not planned for `STATUS.md`. Add explicit note to record Excalidraw file API findings, paste/drop support boundaries, persistence/export risks, and unsupported cases there.

### Missing Items
- Specific Step 1 output: documented current Excalidraw files API/persistence/export findings.
- Specific Step 1 output: upload vs paste vs drag/drop support matrix, including browser/test limitations.
- Specific Step 1 output: pre-change targeted canvas test command/result.

### Suggestions
- Keep Step 1 as design-only; avoid implementation until baseline tests and policy decisions are recorded.
