# Plan Review: Step 4 — Implement navigation/minimap/inspector parity

**Verdict:** ❌ Changes requested

## Findings

1. **No Step 4 implementation plan recorded**
   `STATUS.md` only repeats Step 4 checklist. It does not define files, state model, Excalidraw API boundary, minimap data source, inspector behavior, accessibility, or tests. Cannot approve implementation from checklist alone.

2. **Zoom/fit contract missing**
   Current shell still has disabled zoom/fit UI (`KhanectCanvasWorkspace.tsx:492-498`). Plan must say whether Step 4 wires real actions or removes them. If wiring, define engine-agnostic commands/types in `canvasTypes.ts`, imperative API handling in `CanvasEngineHost.tsx`, expected zoom shape (`appState.zoom`), clamp/step values, reset behavior, and fit behavior via `scrollToContent` if safe. If not feasible, remove primary disabled controls and document limitation in status.

3. **Minimap/overview plan too vague**
   Requirement allows real overview or polished placeholder, but plan must specify exact visual/content contract: placement bottom-right, size, labels, element count/bounds or scene status source, no fake interactive affordance unless wired, empty/error/loading states, and no overlap with bottom-center toolbar or Board menu.

4. **Inspector state contract incomplete**
   Current `CanvasInspector` owns `open` internally and starts from initial selection only. It does not auto-open when selection arrives later. Plan must define desired behavior: closed by default, tiny collapsed rail, optional auto-open on non-empty selection transition, user-collapse override, Escape/toggle handling, and no-selection state reduced to tiny/non-dominant content.

5. **Selection + overview data source not defined**
   `CanvasEngineHost` already emits selected element summaries from `onChange`, but minimap/overview likely needs scene element count/bounds/appState. Plan must define whether workspace uses persisted `persistence.scene`, last `onSceneChange` payload, or new host callback. Avoid coupling workspace to Excalidraw-specific types outside host.

6. **Test delta missing**
   Step 5 owns broad QA, but Step 4 plan still needs unit-test targets for new behavior: zoom controls call host commands or are absent, fit/reset behavior dispatches, minimap placeholder renders honest state, inspector closed by default, inspector opens/toggles with selection, no-selection state compact, and existing insertion/export flows unchanged.

7. **Review ledger still unreliable**
   `STATUS.md` Reviews table remains empty while prior review artifacts include revise verdicts. Later status/history marks steps approved. Before more gates, update ledger/history or record superseding review outcome clearly.

## Required before implementation

Add Step 4 plan note to `STATUS.md` or task artifact with:

- File change list: `KhanectCanvasWorkspace.tsx`, `CanvasEngineHost.tsx`, `canvasTypes.ts`, `CanvasInspector.tsx`, tests, optional styles.
- Zoom/fit decision: real implementation with command API + values, or removal + documented limitation.
- Minimap/overview spec: data source, states, placement, non-fake interactions.
- Inspector spec: default closed, auto-open policy, user override, compact no-selection UI, a11y labels/Escape behavior.
- Layout constraints: bottom-right nav/minimap not overlapping bottom-center toolbar, Board menu, or canvas pointer events.
- Test plan delta and status/review ledger cleanup.

## Approval condition

Resubmit after actionable Step 4 plan exists. Current checklist-only plan not approvable.
