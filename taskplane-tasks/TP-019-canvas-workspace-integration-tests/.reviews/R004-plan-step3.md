# R004 Plan Review — Step 3

Verdict: APPROVE

Step 3 plan fits prompt and Step 0 gaps. Existing tests already cover Library/Templates/Frames/Layout plus toolbar command smoke, so planned additions must stay focused on missing payload/persistence semantics.

Required guardrails:
- Quick toolbar test should assert `scheduleSave` payloads for Sticky, Section, Frame: prior elements preserved, `replace-scene` sent, expected `customData.khanect` metadata present. Avoid duplicating existing command-only toolbar test.
- Review panel test should cover custom sticky text + one concrete section widget metadata. Good non-duplicate gap.
- Loading/no-save coverage: current Review panel disables actions when scene loading, but no explicit waiting copy appears rendered. Either assert disabled buttons + `scheduleSave` not called, or add small honest copy if product wants message. Do not write failing test expecting absent text.
- Use role/name queries only. No selectors unless role/text cannot work.
- Keep changes inside `KhanectCanvasWorkspace.test.tsx` unless tiny UI/accessibility copy needed.

Risk: Existing “creates named frames...” and toolbar command test partially touch Frame/quick actions. New tests need payload-level assertions, not broad UI rechecks.
