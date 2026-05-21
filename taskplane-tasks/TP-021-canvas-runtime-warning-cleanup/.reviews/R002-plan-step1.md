# Plan Review — Step 1: Isolate ref warning source

Verdict: **APPROVE**

## Findings

- R001 gap addressed. Step 1 now names concrete evidence sources: TP-020 artifact/current smoke, `CanvasInspector.tsx`, `button.tsx`, `collapsible.tsx`, and other `CollapsibleTrigger` usages.
- Isolation path sound. Plan maps warning stack to exact composition, then checks whether issue is canvas-specific `render={<Button />}` versus normal trigger usage.
- Classification path adequate. Missing `forwardRef`, invalid `render` child, and wrapper prop/ref mismatch all have explicit decision points.
- Minimal-fix guardrails present. Plan says no visual behavior change, no console filtering, and preserve accessible button semantics.
- Test coverage acceptable for Step 1. `npm run test -- src/canvas` stays targeted; smoke artifact/reproduction covers browser-only warning evidence, with clean smoke gate left for Step 3.

## Non-blocking notes

- Record exact component stack or console excerpt in `STATUS.md`, not only conclusion.
- If fix candidate is `Button` ref forwarding, check all `Button` call sites compile because type surface may change.

## Summary

Plan now concrete enough for isolation before implementation. Proceed to Step 1 execution.
