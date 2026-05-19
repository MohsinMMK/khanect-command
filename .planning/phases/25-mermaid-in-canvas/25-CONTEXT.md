# Phase 25 Context: Mermaid in Canvas

**Milestone:** v1.3 Khanect Canvas  
**Depends on:** Phase 24 Core Drawing Tools  
**Requirements:** MIXD-01, MIXD-02, MIXD-04, MIXD-05, ARTC-02  
**Status:** ready for implementation

## Goal

Let Mermaid diagram artifacts open in Khanect Canvas as editable objects while preserving original Mermaid source as fallback/source text.

Phase 25 bridges existing artifact/source metadata and the manual canvas model from Phase 24. It should support a bounded Mermaid subset first, fail safely for invalid Mermaid, and never corrupt existing saved manual scenes.

## Prior Phase Guarantees

- Phase 22: meeting-integrated Khanect Canvas route/chrome exists.
- Phase 23: scene JSON persists, version checks protect concurrent edits, save-state UI is honest, artifact scene metadata exists.
- Phase 24: manual tools, clear confirmation, shortcut guidance, refresh persistence, and PNG/SVG smoke are verified.
- Current engine: Excalidraw behind Khanect adapter boundary.

## Requirements Covered

- **MIXD-01:** Mermaid source can be stored beside the canvas scene.
- **MIXD-02:** User can render supported Mermaid diagrams into editable canvas objects.
- **MIXD-04:** Mermaid-generated objects and manually added objects can coexist in the same editable canvas.
- **MIXD-05:** Invalid Mermaid fails safely without corrupting the saved scene.
- **ARTC-02:** User can open a generated artifact directly in Khanect Canvas.

## Success Criteria

1. Mermaid source is stored and visible beside canvas.
2. Supported Mermaid flowcharts render into editable canvas nodes/connectors.
3. Mermaid output and manually added objects coexist in one scene.
4. Invalid Mermaid shows a recoverable error and does not corrupt scene.
5. Original Mermaid remains available as source/fallback.
6. Opening a generated Mermaid artifact routes user directly to Khanect Canvas.
7. Existing Phase 24 manual editing and persistence behavior remains green.

## Boundaries

- Keep Mermaid subset bounded: start with simple flowchart nodes/edges; document unsupported syntax.
- Do not implement AI scene object generation; Phase 26.
- Do not implement image upload; Phase 27.
- Do not implement STT command routing; Phase 29.
- Do not change public VPS/DNS/proxy/firewall/Caddy/Compose without explicit approval.
- Preserve required Excalidraw license/attribution.
