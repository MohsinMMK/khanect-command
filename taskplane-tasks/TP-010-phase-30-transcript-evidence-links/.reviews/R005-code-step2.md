## Code Review: Step 2: Implement evidence refs and selected-object UI

### Verdict: APPROVE

### Summary
Step 2 meets stated outcomes: generated canvas objects get compact evidence refs, scene JSON preserves them, inspector shows selected-object evidence, transcript links store/open/highlight target, and missing generated evidence is visible. Quality checks: `cd apps/web && npm run build` passed; `cd apps/api && python manage.py check` passed; targeted web tests passed. Targeted backend tests could not run in this local environment because configured DB host `db` is unresolved.

### Issues Found
None.

### Pattern Violations
- None found.

### Test Gaps
- No blocking gaps. Backend evidence tests exist but were not runnable locally without project database service.

### Suggestions
- Consider legacy `sourceSegment` fallback in inspector later so older Phase 29 scenes can open transcript evidence instead of only showing missing-evidence warning.
