## Code Review: Step 1: Design frames, exports, Markdown, and sync warnings

### Verdict: APPROVE

### Summary
Step 1 design covers required outcomes: frame schema/UI, honest slides/PPTX limitation, PNG/SVG path, Markdown content, Mermaid/source warning behavior, preservation, and baseline result. No code implementation yet; changed files are design artifact plus STATUS checkbox updates. Quality checks skipped: no `.pi` config and `apps/web/package.json` has no `typecheck`, `lint`, or `format:check` script.

### Issues Found
- None.

### Pattern Violations
- None.

### Test Gaps
- None for design step. Baseline targeted test result recorded in design artifact.

### Suggestions
- During implementation, ensure slides-ready Markdown wording is unambiguous in UI so users do not infer PPTX export.
