# Phase 23 Research — Scene Persistence

## Recommended Approach
Use a first-party `CanvasScene` backend model plus REST endpoints and a frontend debounced save hook.

## Backend Shape
- Add `CanvasScene` linked to workspace, meeting, and optional generated artifact.
- Store engine-agnostic `scene_json` as JSON, `source_type`, optional `source_text`, integer `version`, `status`, and `last_error`.
- Use optimistic concurrency: client sends known version; backend rejects stale updates with HTTP 409 and returns latest version.
- Track timestamps and owner/workspace access through existing workspace patterns.

## Frontend Shape
- Add typed API helpers for get/create/update canvas scene.
- Extend canvas types with serializable scene payload and save status.
- Add a debounced save hook used by `KhanectCanvasWorkspace`.
- Show save state in existing header/inspector: loading, saving, saved, failed, conflict.
- Load meeting scene when opening Canvas from a meeting; refresh should restore stored content.

## Testing
- Backend tests: create/list/get/update, version conflict, workspace access, artifact attachment metadata.
- Frontend tests: load state, debounced save state, failed/conflict state, refresh/re-render keeps saved scene payload.
- Build/tests remain required gates.

## Deferred
- Rich Mermaid conversion, AI object generation, binary media, evidence links, and export flows are later phases.
