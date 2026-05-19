## Plan Review: Step 1: Design evidence/ref + regeneration flow

### Verdict: APPROVE

### Summary
Step 1 plan now addresses R001 blockers. `30-01-PLAN.md` defines versioned evidence schema, Phase 29 attachment path, selected-object UI/warnings, jump/highlight behavior, bounded regeneration rules, compatibility, risks, and baseline test result is recorded in STATUS.

### Issues Found
- None.

### Missing Items
- None.

### Suggestions
- During implementation, keep `refKey` fallback deterministic without relying on transient object ids before final element ids are assigned.
- Consider naming exact UI state for stale refs separately from missing refs if source lookup can distinguish both cheaply.
