# Plan Review — Step 1: Isolate ref warning source

Verdict: **REQUEST CHANGES**

## Blocking issues

1. **Plan not concrete enough.** STATUS only repeats Step 1 outcomes. Need actual isolation method before coding: inspect TP-020 smoke JSON/console log, reproduce `npm run test:canvas:e2e`, capture warning stack/component stack, then map stack to source file/line.

2. **Likely source must be explicitly tested.** Current code has canvas-specific composition:
   - `apps/web/src/canvas/CanvasInspector.tsx:134`
   - `<CollapsibleTrigger render={<Button ... />}>`
   - `Button` in `components/ui/button.tsx` is plain function component, not `forwardRef`.

   Base UI trigger likely injects ref into rendered child, producing ref warning. Plan must validate this hypothesis against other `CollapsibleTrigger` usages that render native trigger directly.

3. **Classification criteria need proof path.** “missing `forwardRef`, invalid `asChild` child, or wrapper mismatch” is right taxonomy, but plan needs evidence for each branch:
   - If `Button` lacks ref support, fix candidate is ref-forwarding `Button` wrapper.
   - If `render={<Button />}` contract rejects function components, fix usage to render primitive DOM/button or supported render function.
   - If `CollapsibleTrigger` wrapper drops/renames props/ref, fix wrapper typing/forwarding.

4. **Targeted test command alone cannot prove warning removal.** `npm run test -- src/canvas` should run, but Vitest may not surface browser runtime warnings. Step 1 should use smoke artifact/reproduction for isolation and save finding in STATUS; Step 3 can be final clean-smoke gate.

## Required plan additions

- Name files to inspect: `CanvasInspector.tsx`, `button.tsx`, `collapsible.tsx`, TP-020 artifact JSON/log.
- Record expected minimal fix candidate before Step 2, with no visual/UX changes.
- Do not silence `console.error` or filter warning out of smoke.
- Preserve accessible button semantics for inspector Open/Collapse trigger.

## Summary

Scope right. Current Step 1 plan too outcome-only. Add concrete reproduction + component-stack tracing + hypothesis validation before implementation.
