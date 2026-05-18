---
phase: 23-scene-persistence
plan: 01
subsystem: canvas scene persistence
tags:
  - canvas
  - persistence
  - artifacts
dependency_graph:
  requires:
    - Phase 22 canvas shell
  provides:
    - versioned CanvasScene storage
    - meeting canvas scene REST API
    - frontend debounced scene save state
  affects:
    - apps/api/core
    - apps/web/src/canvas
    - apps/web/src/components/ArtifactPanel.tsx
tech_stack:
  added:
    - Django CanvasScene model and migration
    - React debounced persistence hook
  patterns:
    - optimistic concurrency via scene version
    - honest save/error/conflict UI
key_files:
  created:
    - apps/api/core/migrations/0011_canvasscene.py
    - apps/api/core/tests/test_canvas_scenes.py
    - apps/web/src/canvas/useCanvasScenePersistence.ts
  modified:
    - apps/api/core/models.py
    - apps/api/core/serializers.py
    - apps/api/core/views.py
    - apps/api/core/urls.py
    - apps/web/src/api.ts
    - apps/web/src/canvas/canvasTypes.ts
    - apps/web/src/canvas/CanvasEngineHost.tsx
    - apps/web/src/canvas/KhanectCanvasWorkspace.tsx
    - apps/web/src/canvas/CanvasInspector.tsx
    - apps/web/src/canvas/KhanectCanvasWorkspace.test.tsx
    - apps/web/src/components/ArtifactPanel.tsx
    - apps/web/src/components/ArtifactPanel.test.tsx
decisions:
  - Store one versioned first-party CanvasScene per meeting by default; optional artifact link attaches metadata without Mermaid or AI conversion.
  - Use optimistic PATCH version checks; 409 returns latest scene payload and leaves local edits visible.
metrics:
  duration: 10min
  completed_at: 2026-05-18T15:54:18Z
---

# Phase 23 Plan 01: Scene Persistence Summary

Minimum durable Khanect Canvas persistence implemented: meeting canvases now load/create a versioned scene, debounce-save engine payloads, and expose loading/saving/saved/failed/conflict states.

## Completed Tasks

| Task | Result | Commit |
| --- | --- | --- |
| 1 Backend CanvasScene model | Added workspace/meeting/artifact-linked `CanvasScene` model with scene JSON, source, version, status, error, timestamps, and migration `0011_canvasscene.py`. | `0ba0779` |
| 2 Backend serializers and REST endpoints | Added `GET /api/meetings/<meeting_id>/canvas-scene/` and `PATCH /api/canvas-scenes/<scene_id>/` with workspace checks, artifact validation, and 409 conflict payloads. | `bf415b1` |
| 3 Frontend typed API and persistence hook | Added typed canvas scene API helpers plus `useCanvasScenePersistence` with debounced saves and conflict/error state. | `35a1242` |
| 4 Excalidraw scene load/save wiring | Passed stored scene JSON into canvas host and emitted engine changes through app-level scene payload. | `35a1242` |
| 5 Honest UI and artifact attachment affordance | Added save-state badges/inspector copy and artifact panel attached-canvas/honest-unavailable affordance. | `35a1242` |
| 6 Validation and summary | Ran feasible backend/frontend validation and wrote this summary. | pending docs commit |

## API Endpoints

- `GET /api/meetings/<meeting_id>/canvas-scene/` — returns latest meeting scene or creates initial manual scene.
- `PATCH /api/canvas-scenes/<scene_id>/` — accepts `version`, `scene_json`, `source_type`, `source_text`, and optional `artifact`; increments version on accepted update.
- Stale PATCH returns HTTP 409 with `{ detail, status: "conflict", scene }`.

## Save-State Behavior

- `loading`: meeting canvas waits for saved scene before mounting engine.
- `saving`: engine changes are queued via debounce.
- `saved`: latest accepted server version is shown in inspector.
- `failed`: API error text is visible to assistive tech and inspector.
- `conflict`: stale writes surface latest server scene metadata without silently overwriting local edits.

## Validation

| Command | Result |
| --- | --- |
| `cd apps/api && python manage.py test core.tests.test_canvas_scenes` | Blocked: local global Python lacks Django (`ModuleNotFoundError: No module named 'django'`). |
| `cd apps/api && .venv/Scripts/python.exe manage.py makemigrations --check --dry-run core` | Passed; no model changes detected. Warning: DB host `db` not resolvable for migration-history check. |
| `cd apps/api && .venv/Scripts/python.exe manage.py check` | Passed; no system check issues. |
| `cd apps/api && .venv/Scripts/python.exe manage.py test core.tests.test_canvas_scenes` | Blocked: Postgres host `db` not resolvable in local environment. |
| `cd apps/web && npm run test -- KhanectCanvasWorkspace.test.tsx ArtifactPanel.test.tsx` | Passed; 2 files, 14 tests. |
| `cd apps/web && npm run test` | Passed; 9 files, 41 tests. |
| `cd apps/web && npm run build` | Passed; Vite chunk-size warning remains. |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Used project API virtualenv for Django checks**
- **Found during:** Task 1 validation.
- **Issue:** `python manage.py ...` used global Python without Django installed.
- **Fix:** Re-ran feasible checks with `apps/api/.venv/Scripts/python.exe`.
- **Files modified:** None.
- **Commit:** N/A.

## Known Stubs

None blocking plan goal. Existing inspector aria label still uses "placeholder" wording, but UI content now reflects Phase 23 persistence and does not block durable save/load.

## Risks / Deferred Work

- Backend API tests are written but could not execute locally because configured Postgres host `db` is unavailable outside supported Compose/VPS environment.
- Excalidraw scene payload is persisted as engine JSON behind adapter boundary; later phases should normalize schema before AI/Mermaid/media features depend on it.
- Conflict UI reports latest server version but does not yet offer merge/reload controls; Phase 24+ can add explicit recovery actions.

## Self-Check: PASSED

- FOUND: `apps/api/core/migrations/0011_canvasscene.py`
- FOUND: `apps/api/core/tests/test_canvas_scenes.py`
- FOUND: `apps/web/src/canvas/useCanvasScenePersistence.ts`
- FOUND: `.planning/phases/23-scene-persistence/23-01-SUMMARY.md`
- FOUND commits: `0ba0779`, `bf415b1`, `35a1242`
