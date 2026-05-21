# Plan Review: Step 1 — Workspace Integration Coverage

Verdict: **Approve with minor cautions**

## Checks
- PROMPT read: yes.
- STATUS read: yes.
- Step 0 baseline present: 34 workspace tests pass.
- Step 1 plan recorded in STATUS discoveries.

## Good
- Plan targets uncovered gaps, not broad e2e/browser scope.
- Menu accessibility plan matches component: `aria-expanded`, `aria-controls`, section buttons, Close behavior.
- Escape explicitly out-of-scope because no handler exists. Good restraint.
- Start/default shell plan uses menu path, not duplicate hidden blank shell assertions.
- Quick action plan adds payload/persistence assertions beyond existing command-only test.
- Review widget plan covers UI-to-scene integration, complementing helper-level `reviewWidgets.test.ts`.
- Risks identify selector avoidance and Date-dependent IDs.

## Cautions
- Existing test already clicks toolbar `Add sticky note`, `Add section`, `Add frame` and checks `replace-scene`. New quick-action test must assert saved scene payload/metadata and prior-element preservation only; avoid repeating command-only assertions.
- Review widget helper tests already validate core metadata shape. Workspace tests should validate wiring from controls/input to `scheduleSave`, not re-test builder internals exhaustively.
- Board menu section assertion may be brittle if labels change. Keep it as contract only if product requires complete section set.
- Loading/no-save review panel case should verify disabled buttons plus `scheduleSave` not called. Do not rely on internal `canRenderEngine` details.

## Required before Step 2/3
- Keep all added tests in `KhanectCanvasWorkspace.test.tsx` unless role/text queries truly fail.
- Use role/name queries first.
- Use flexible matchers for generated IDs/timestamps.
- Record final added test count and commands in STATUS.

Proceed to implementation.
