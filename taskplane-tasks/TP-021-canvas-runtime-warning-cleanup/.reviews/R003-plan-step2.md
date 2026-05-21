# R003 Plan Review — Step 2: Apply minimal fix

Result: APPROVE

Findings:
- Step 1 evidence sufficient. Warning isolated to `CanvasInspector` using `CollapsibleTrigger render={<Button ... />}` with non-ref-forwarding `Button`.
- Planned fix `Button` -> `React.forwardRef` matches root cause. Minimal, no console filtering, no canvas UX rewrite.
- Step 2 scope aligns prompt: preserve button semantics, accessible text (`Open`/`Collapse`), keyboard behavior, shadcn preset untouched.

Implementation guardrails:
- Forward ref to `ButtonPrimitive`, not DOM wrapper.
- Keep `data-slot="button"`, `buttonVariants`, default `variant`/`size`, `className` merge unchanged.
- Add `Button.displayName = "Button"` if using `forwardRef`, for DevTools/test clarity.
- Do not change `CanvasInspector` trigger copy or smoke filtering.

Required Step 2 verification:
- `cd apps/web && npm run test -- src/canvas`

Step 3 still must prove browser console clean via `npm run test:canvas:e2e` plus full tests/build.
