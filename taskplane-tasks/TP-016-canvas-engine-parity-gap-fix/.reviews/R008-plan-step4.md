# R008 Plan Review — Step 4

Verdict: REVISE

## Findings

### P1 — Step 4 plan can falsely pass whitespace gate

- Current plan says run `git diff --check`.
- Evidence: working tree has committed task changes, so plain `git diff --check` returns clean, but integrated branch diff still fails:
  - `git diff --check master...HEAD`
  - `git diff --check c8205ce..HEAD`
- Current failing file:
  - `taskplane-tasks/TP-016-canvas-engine-parity-gap-fix/artifacts/step3-console.txt:4`
  - `taskplane-tasks/TP-016-canvas-engine-parity-gap-fix/artifacts/step3-console.txt:6`
- Impact: Step 4 could mark complete while final completion criterion still fails.
- Fix: Update Step 4 plan/status to use integrated diff check, preferably `git diff --check master...HEAD` plus plain `git diff --check` before final handoff. Then strip trailing whitespace from `step3-console.txt` or regenerate normalized artifact.

### P2 — TP-015 review markdown check needs explicit command/result

- Prompt requires TP-015 review markdown whitespace cleaned or rationale recorded.
- Current Step 4 plan has checkbox only, no verification method/result format.
- Evidence: `git diff --check master...HEAD -- taskplane-tasks/TP-015-top-whiteboard-parity/.reviews` currently returns clean.
- Fix: Record exact command/result in `STATUS.md`, or note no TP-015 review markdown whitespace remains in current branch diff.

## Notes

- Step 4 scope is correct: whitespace, TP-015 review artifacts, parity shell, UI text tests.
- No need for full suite/build in Step 4; Step 5 owns that.
- Add short visual parity confirmation based on Step 3 screenshot/artifacts, and rerun targeted tests only if Step 4 changes UI text/source.

## Checks run

- Read `PROMPT.md`
- Read `STATUS.md`
- `git status --short && git diff --check`
- `git diff --check master...HEAD`
- `git diff --check c8205ce..HEAD`
- `git diff --check master...HEAD -- taskplane-tasks/TP-015-top-whiteboard-parity/.reviews`
