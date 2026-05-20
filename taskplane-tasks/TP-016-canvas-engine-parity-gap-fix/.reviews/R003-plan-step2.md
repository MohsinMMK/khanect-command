# R003 Plan Review — Step 2: Implement Excalidraw engine recovery

Verdict: REQUEST_CHANGES

## Findings

### 1. Prior code review verdict misrecorded
- File: `taskplane-tasks/TP-016-canvas-engine-parity-gap-fix/STATUS.md`
- Severity: Medium
- Issue: Reviews table records `R002-code-step1.md` as `APPROVE`, but file verdict is `REQUEST_CHANGES`.
- Impact: Step 2 appears unblocked while previous review changes may be unresolved. Audit trail unreliable.
- Fix: Record actual R002 verdict, document fixes for R002 findings, then add follow-up review or note why resolved.

### 2. Step 2 plan still too abstract for Excalidraw recovery
- File: `taskplane-tasks/TP-016-canvas-engine-parity-gap-fix/STATUS.md`
- Severity: Medium
- Issue: Plan says disable default chrome and memoize props, but does not record exact supported Excalidraw API/prop path after inspecting typings/source.
- Impact: Current `CanvasEngineHost.tsx` still passes inline `UIOptions` and likely still mounts `DefaultMainMenu`/`LayerUI`, same crash area. Implementation may become guesswork.
- Fix: Before code, record exact Step 2 implementation plan: which Excalidraw props/children/render options suppress default UI, which objects get `useMemo`, which callbacks stay stable, and fallback if `LayerUI` still mounts.

### 3. Step 2 browser-ready proof needs explicit command/evidence path
- File: `taskplane-tasks/TP-016-canvas-engine-parity-gap-fix/STATUS.md`
- Severity: Low
- Issue: Runtime smoke criteria exist, but Step 2 plan does not name concrete browser smoke command/artifacts to prove `data-canvas-status="ready"` and no max-depth console error.
- Impact: Mocked tests can pass while browser still crashes. Step 2 checklist requires browser ready.
- Fix: Add Step 2 smoke path: local URL/session setup, console capture, status selector check, wait duration, saved artifact paths. Step 3 can cover deeper parity interactions.

## What looks good
- Root cause hypothesis matches TP-015/TP-016 evidence: React 19 plus Excalidraw 0.18 default chrome loop in `DefaultMainMenu`/`LayerUI`.
- Prop-level fix before dependency churn is correct.
- Required preservation list is complete: scene change, selection, export, image add, clear/delete, replace-scene, zoom/fit.
- Fallback order is sane: supported prop fix first, dependency compatibility only if needed, no fake usable canvas.

## Required Step 2 plan updates
- Fix STATUS review ledger for R002.
- Add concrete Excalidraw API findings from installed package/source or documented typings.
- Add implementation checklist covering memoized `UIOptions`/render props, ready transition, command preservation, and tests.
- Add browser smoke artifact paths for Step 2 ready proof.

