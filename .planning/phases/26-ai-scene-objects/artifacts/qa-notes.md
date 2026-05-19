# Phase 26 QA Notes

Date: 2026-05-19

## Automated QA Coverage

- Valid AI scene JSON renders editable Excalidraw-style objects with `customData.khanect.source = "ai_scene"`.
- Invalid AI JSON parse failure does not call `scheduleSave` and does not issue `replace-scene`.
- Invalid AI schema cases reject unsupported element types, excess element counts, out-of-range line/arrow vectors, and duplicate normalized IDs.
- AI-generated objects merge with manual and Mermaid-generated elements and preserve `scene_json.khanect.mermaid` plus `scene_json.khanect.aiScene`.
- Pending unsaved manual engine changes are preserved when AI JSON renders before debounce save completes.
- Pending Mermaid render payload is preserved when AI JSON renders before persistence state updates.
- Source metadata policy verified: Mermaid source wins persisted `source_type/source_text` for mixed Mermaid+AI scenes; AI provenance remains in scene JSON.

## Manual Browser QA

Headless worker has no browser automation harness configured. UI flows are covered by React/Vitest workspace tests using mocked canvas host and persistence.
