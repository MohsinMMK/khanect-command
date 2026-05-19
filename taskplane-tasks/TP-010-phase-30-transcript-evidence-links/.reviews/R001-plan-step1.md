## Plan Review: Step 1: Design evidence/ref + regeneration flow

### Verdict: REVISE

### Summary
Step 1 plan not yet recorded at required design depth. Current STATUS has discovery notes and generic checklist, but no concrete evidence schema, attachment path, UI/navigation behavior, regeneration flow, risks, or baseline test results.

### Issues Found
1. **[Severity: important]** — Missing Step 1 design artifact. Prompt requires defining evidence ref schema, scene metadata, Phase 29 attachment path, selected-object UI, jump/highlight behavior, and bounded regeneration flow. STATUS/plan only list these as unchecked outcomes. Fix: record concrete decisions in STATUS.md or phase plan before implementation starts.
2. **[Severity: important]** — Evidence schema scope not pinned to EVID-01 ref types. Requirements include transcript segments, agenda chunks, decisions, action items, research results, or summaries; current plan does not specify discriminated ref shape, stable IDs, labels/snippets, confidence/missing state, or where refs live on object vs scene metadata. Fix: define minimal versioned schema and backward-compatible handling for old scenes.
3. **[Severity: important]** — Regeneration flow not bounded enough to guide implementation. Plan says “bounded deterministic selected object/region regeneration” but does not define how linked refs resolve into context, how selected region differs from single object, what happens when refs are missing/stale, or how schema safety/editability is preserved. Fix: document input selection rules, context resolution, deterministic fallback, error/warning behavior, and scene update boundaries.

### Missing Items
- Baseline targeted tests have not been run or recorded, despite Step 1 checkbox.
- Risk notes absent: stale/deleted transcript refs, old scenes with no evidence, mixed generated/manual selections, unsupported jump targets.

### Suggestions
- Keep schema compact: `customData.khanect.evidenceRefs[]` plus scene-level `khanect.evidence` index/version can cover persistence and UI without large duplicated transcript text.
