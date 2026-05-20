# R007 Code Review — Step 3: Verify drawing and parity interactions

Verdict: CHANGES REQUESTED

## Findings

### P1 — Step 3 QA script does not fail on console regressions

- File: `taskplane-tasks/TP-016-canvas-engine-parity-gap-fix/artifacts/step3-parity-qa.mjs:11-14,77-85`
- Evidence: `step3-console.txt` records an `error:` React warning. Script only saves console output; it never rejects `error`, `pageerror`, or forbidden crash text such as `Maximum update depth exceeded`.
- Impact: Required outcome says browser QA must prove no React maximum update depth crash. Current script could pass with max-depth/error output as long as `data-canvas-status="ready"` appears.
- Fix: Add console assertion before writing results/closing browser. Fail on `pageerror`, `Maximum update depth`, uncaught exceptions, and unexpected `error` console entries. If known React warning remains acceptable for this step, document allowlist explicitly and still fail max-depth.

### P1 — Review ledger marks failed reviews as approved

- Files: `taskplane-tasks/TP-016-canvas-engine-parity-gap-fix/STATUS.md:82-90`, `.reviews/R005-code-step2.md`, `.reviews/R006-plan-step3.md`
- Evidence: R005 file verdict is `CHANGES REQUESTED`; STATUS records R005 as `APPROVE`. R006 file verdict is `REQUEST_CHANGES`; STATUS records R006 as `APPROVE`.
- Impact: Audit trail falsely claims Step 2/Step 3 plan approval while unresolved review blockers remain, including tunnel-rat stale UI risk that Step 3 was supposed to cover.
- Fix: Correct ledger to actual verdicts or add follow-up approval review files after fixes. Do not mark Step 3 complete until R006 requested coverage is satisfied.

### P2 — Board-menu section assertions are tautological

- File: `taskplane-tasks/TP-016-canvas-engine-parity-gap-fix/artifacts/step3-parity-qa.mjs:57-66`
- Issue: For `Templates` and `Library`, assertion checks `text.includes(section)`. Those words are tab labels always present inside `#canvas-board-menu`, even if clicking tab fails and panel content never changes.
- Impact: Script can report `boardMenuSectionsReachable: true` while Templates/Library panels are not reachable. This leaves R006 parity concern unproven.
- Fix: Assert section-specific panel content or IDs after each click: `#canvas-panel-templates` + `Starter templates`, `#canvas-panel-library` + `Khanect technical library`, `#canvas-panel-review` + `Review widgets panel`. Also close/reopen menu once to cover stale tunneled/UI state.

### P2 — Creation proof can pass without object insertion

- File: `taskplane-tasks/TP-016-canvas-engine-parity-gap-fix/artifacts/step3-parity-qa.mjs:47-52`
- Issue: `creationVerified` passes on status text `Added sticky note.` without comparing object count before/after or inspecting scene/canvas state.
- Impact: Stale status text or failed scene update could still pass. Requirement asks basic creation path verified, not only button status copy.
- Fix: Capture initial object count, click creation control, wait for count increase, and optionally verify minimap/canvas element count via scene API/status. Prefer toolbar drag/object creation if feasible; sticky-note UI path is acceptable only with hard scene-count proof.

### P3 — Step 3 artifacts fail whitespace gate

- File: `taskplane-tasks/TP-016-canvas-engine-parity-gap-fix/artifacts/step3-console.txt:4,6`
- Evidence: `git diff --check c8205ce..HEAD` reports trailing whitespace in console artifact.
- Impact: Prompt says do not repeat artifact whitespace issues; Step 4 gate already failing.
- Fix: Strip trailing whitespace from text artifacts or normalize console output before writing.

## Checks run

- `git diff c8205ce9796f405600d2a5f0f3bed2b65eae1eb6..HEAD --name-only` — failed: baseline full hash unavailable locally.
- `git diff c8205ce..HEAD --name-only` — reviewed changed files.
- `git diff c8205ce..HEAD` — reviewed full diff.
- `git diff --check c8205ce..HEAD` — fails on `step3-console.txt` trailing whitespace.
