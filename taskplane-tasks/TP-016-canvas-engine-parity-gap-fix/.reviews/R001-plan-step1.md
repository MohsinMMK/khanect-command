# R001 Plan Review — Step 1: Design crash fix

Verdict: APPROVE

## Why
- Step 0 evidence recorded: browser repro, console stack, targeted baseline tests.
- Root cause plausible: Excalidraw default chrome (`DefaultMainMenu` / `LayerUI`) under React 19, not Khanect recovery shell alone.
- Fix path sensible: keep engine, suppress default Excalidraw chrome first, memoize unstable props/callbacks, avoid dependency churn.
- Runtime smoke criteria strong: ready status, no paused/unavailable text, no max-depth console error, basic object present, menu reachable, inspector collapsed, screenshot saved.
- Test/evidence plan matches task: targeted tests, browser artifacts, full final suite/build later.
- Whitespace policy explicit and aligned with prompt.

## Required guardrails for Step 2
- Inspect installed Excalidraw typings/source before changing props. Current code still mounts default chrome while passing inline `UIOptions`; plan must become concrete API usage, not guesswork.
- Memoize `UIOptions` and any render/options objects. Inline object props risk repeated internal updates.
- Prove chrome suppression removes stack, not only hides recovery text. Browser console must be clean for maximum-depth error.
- Preserve `onChange`, selection propagation, export, image add, delete, clear, replace-scene, zoom/fit. If any command breaks, record limitation honestly.
- Avoid React/Excalidraw dependency changes unless prop-level fix fails and lockfile/build/tests stay clean.
- Do not use programmatic insertion as sole proof if real drawing surface remains unusable. It may supplement smoke, not replace engine availability.

## Risks
- `UIOptions` may not disable all `LayerUI` paths in Excalidraw 0.18. Need fallback ready.
- `excalidrawAPI` callback may fire before later internal loop. Smoke must wait long enough and watch console.
- Tests with mocked Excalidraw can pass while browser still crashes. Playwright evidence is mandatory.

## Decision
Plan adequate. Proceed to Step 2 with guardrails above.
