# Khanect Canvas Engine Decision

**Status:** Accepted for Phase 22 shell  
**Date:** 2026-05-18  
**Decision:** Use `@excalidraw/excalidraw` behind a Khanect-owned adapter boundary.

## Context

Khanect Canvas v1.3 needs a standalone, editable, meeting-native canvas foundation that can grow into scene persistence, Mermaid coexistence, AI-generated scene objects, images, icons, transcript evidence, smart layout, comments, review widgets, and exports. Phase 22 proves shell, navigation, engine fit, and honest scope boundaries. It does not add durable scene storage or meeting artifact wiring.

## Chosen Engine

Phase 22 uses `@excalidraw/excalidraw` because it provides a real freeform canvas with shapes, arrows, text, images, scene data, libraries, and export-oriented APIs while staying compatible with the current React/Vite app. Package use is wrapped by `CanvasEngineHost` so app code depends on Khanect-owned props and status types instead of spreading engine-specific APIs across product chrome.

## Adapter Boundary

Current boundary:

- `apps/web/src/canvas/canvasTypes.ts` defines Khanect canvas status and mode types.
- `apps/web/src/canvas/CanvasEngineHost.tsx` owns Excalidraw imports, CSS, UI options, loading, error, ready state, and imperative API reference.
- `apps/web/src/canvas/KhanectCanvasWorkspace.tsx` owns Khanect product chrome, toolbar shell, inspector placeholders, navigation callbacks, and mobile notice.

Future phases should keep persistence, meeting artifact links, evidence metadata, and AI object mapping behind Khanect scene adapters before touching engine APIs directly.

## Legal and Attribution Handling

Excalidraw is MIT licensed. Khanect may embed the package, but required license notices, package metadata, and attribution files must remain intact in source, dependency records, and release artifacts where applicable. Do not remove or rewrite upstream license notices.

User-facing product chrome must remain Khanect-branded. Khanect Canvas is not an exact Excalidraw clone, and the application must not imply ownership of upstream Excalidraw work beyond permitted package use. Product UI should keep distinct Khanect navigation, inspector, source/status language, and meeting-native workflows.

## Alternatives Considered

| Option | Result | Reason |
| --- | --- | --- |
| `@excalidraw/excalidraw` | Selected | Best open-source fit for freeform whiteboard, scene JSON, images, arrows, exports, and quick Phase 22 shell delivery. |
| tldraw | Deferred | Strong SDK, but current production licensing can require commercial terms. Not free-first by default. |
| React Flow / xyflow | Adjunct only | Excellent node-edge diagrams, but not broad enough for whiteboard, stickies, images, and freeform review space. |
| Fabric.js | Deferred | MIT and flexible, but would require building too much editor infrastructure. |
| React Konva / Konva | Deferred | MIT and powerful primitives, but too low-level for v1.3 delivery speed. |
| Fully custom | Rejected for v1.3 | Highest control, highest risk, duplicates mature editor work. |

## Known Risks

- Bundle size can grow because Excalidraw pulls a substantial editor stack. Current Vite build passes with a chunk-size warning.
- Default editor UI can resemble upstream Excalidraw. Khanect chrome and later tool binding must stay distinct.
- Deeper tool control, scene persistence, and object metadata mapping need careful adapter design in Phases 23 and 24.
- If engine APIs block evidence metadata or mixed Mermaid/object workflows, revisit the adapter before adding irreversible app-wide coupling.

## Phase 23 Readiness

Scene Persistence should add a Khanect scene model and persistence boundary first, then map to Excalidraw scene elements inside the adapter. Persisted data should include Khanect metadata for future meeting evidence links, AI provenance, and export records rather than relying only on raw engine data.
