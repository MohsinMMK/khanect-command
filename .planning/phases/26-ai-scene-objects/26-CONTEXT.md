# Phase 26 Context: AI Scene Objects

**Milestone:** v1.3 Khanect Canvas  
**Depends on:** Phase 25 Mermaid in Canvas  
**Requirements:** MIXD-03, MIXD-04, MIXD-05, ARTC-03  
**Status:** ready for implementation

## Goal

Let Khanect accept AI-generated structured canvas scene objects directly, validate them before persistence/rendering, and merge them safely with manual and Mermaid-generated canvas content.

Phase 26 completes the mixed-source diagram foundation before images, libraries, STT routing, evidence links, and smart layout.

## Prior Phase Guarantees

- Phase 23 stores canvas scene JSON, source type/text, version, status, and error metadata.
- Phase 24 manual drawing tools and persistence are verified.
- Phase 25 Mermaid source/render flow is verified for bounded flowcharts.
- Current canvas engine remains isolated behind Khanect canvas boundaries.

## Requirements Covered

- **MIXD-03:** AI can generate structured canvas objects directly, not only Mermaid text.
- **MIXD-04:** Mermaid-generated objects and AI-generated objects can coexist in the same editable canvas.
- **MIXD-05:** Invalid Mermaid or invalid AI scene JSON fails safely without corrupting the saved scene.
- **ARTC-03:** Preserve source type, source text, scene JSON, version, status, and error metadata for canvas artifacts.

## Success Criteria

1. `KhanectCanvasScene` schema defines allowed AI scene elements and metadata.
2. Backend and/or frontend validates AI scene JSON before persistence/rendering.
3. Valid AI scenes render as editable canvas elements.
4. Invalid AI scene JSON fails safely with recoverable/stored error state and no saved scene corruption.
5. Mermaid-sourced, AI-sourced, and manual objects can coexist in one artifact/scene.
6. Existing Phase 24/25 tests remain green.

## Boundaries

- Do not implement STT command routing; Phase 29.
- Do not implement image upload; Phase 27.
- Do not implement icon libraries; Phase 28.
- Do not implement evidence links/regeneration; Phase 30.
- Do not implement smart layout/connectors; Phase 31.
- Do not change public VPS/DNS/proxy/firewall/Caddy/Compose without explicit approval.
