# Phase 23 Context — Scene Persistence

## Roadmap Goal
Canvas scenes survive refresh and can attach to artifacts.

## Requirements
- CANV-04: User can save, reload, and refresh a canvas scene without losing objects.
- CANV-05: User sees honest save state: saving, saved, failed, and conflict/error.
- ARTC-01: User can attach a canvas scene to a meeting artifact.
- ARTC-03: System stores source type, source text, scene JSON, version, status, and error metadata for canvas artifacts.

## Existing Foundation
- Phase 22 created `apps/web/src/canvas/` shell, Excalidraw host, meeting-aware workspace, inspector, and tests.
- Backend app lives in `apps/api/core/` with Django models, serializers, views, urls, tasks, and tests.
- Frontend API client lives in `apps/web/src/api.ts`.
- Current canvas scene is local-only; persistence must be explicit and honest.

## Constraints
- Data first. Events second. AI third. UI always honest.
- Store scene data before any future AI or artifact workflow depends on it.
- Use idempotent, versioned writes where possible.
- Preserve CPU-only MVP constraints; no new heavy always-on services.
- Keep Excalidraw engine details isolated behind canvas adapter types.
