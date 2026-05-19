## Plan Review: Step 1: Design frames, exports, Markdown, and sync warnings

### Verdict: REVISE

### Summary
Step 1 plan is not yet recorded. `STATUS.md` still has Step 1 design checkboxes unchecked and no concrete schema/export/sync decisions; only broad phase plan exists in `33-01-PLAN.md`.

### Issues Found
1. **[Severity: important]** — Missing Step 1 design details block implementation readiness. Add concrete decisions for frame metadata/UI, slides export format and PPTX limitation, PNG/SVG export path, Markdown sections/data sources, Mermaid/source sync supported vs unsupported cases, preservation/no-fake-success rules, risks, and baseline test results in `STATUS.md` or linked phase artifact.

### Missing Items
- Frame metadata schema and named-frame UI controls.
- Presentation/slides export strategy, including honest non-PPTX fallback if no dependency added.
- PNG/SVG export strategy and failure behavior.
- Markdown content/data mapping for diagram, decisions, action items, sources, evidence, review widgets.
- Mermaid/source sync support matrix and unsupported-warning behavior.
- Preservation rules for existing evidence/review/layout/template metadata and no-fake-success policy.
- Risks/approach record and targeted baseline test command/results.

### Suggestions
- Keep design concise but specific enough that Steps 2–3 can implement without re-deciding export formats or sync semantics.
