# R005 Plan Review — Step 3 toolbar/inspector component tests

Verdict: APPROVE

## Checks
- PROMPT scope matches plan: component/runtime tests only, no e2e/browser scope.
- Step 3 plan targets missing files: `CanvasToolbar.test.tsx`, `CanvasInspector.test.tsx`.
- Plan covers required toolbar areas: accessible names, active state, quick-create callbacks, export callbacks.
- Plan covers required inspector areas: collapsed/default state, selected-object state, evidence/regenerate/review controls.
- Query strategy acceptable: role/text first; current components expose labels and button names enough for most assertions.

## Notes for implementation
- `CanvasInspector` default with no selection renders collapsed. Test board/no-selection details by clicking `Open`, then assert `Board context`, `Nothing selected`, disabled review controls.
- Toolbar “board menu” visual button name is `More`, not `Board menu`. Test `onOpenBoardMenu` via role button name `More` unless component adds accessible label intentionally.
- Inspector selected-object test should use realistic `customData.khanect.evidenceRefs` and review metadata. Include one `transcript_segment` to verify `onOpenEvidence` callback.
- Avoid CSS/class assertions except `aria-pressed`/disabled states. jsdom cannot prove responsive visibility.
- Keep tests at component contract level. Do not mock full workspace or Excalidraw here.

## Risk
- Low. Main risk is brittle text overreach in inspector. Prefer stable role/name/callback assertions.
