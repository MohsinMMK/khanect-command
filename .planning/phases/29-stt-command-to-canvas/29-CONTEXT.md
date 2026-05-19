# Phase 29 Context: STT Command to Canvas

**Milestone:** v1.3 Khanect Canvas  
**Depends on:** Phase 28 Icons and Shape Libraries  
**Requirements:** STTC-01, STTC-02, STTC-03, STTC-04, STTC-05, ARTC-04  
**Status:** ready for implementation

## Goal

Let users say or type canvas/diagram commands from meeting context, route those commands into bounded async canvas artifact jobs, surface queued/processing/ready/failed states, and open completed AI-generated canvases for editing.

## Prior Phase Guarantees

- Manual canvas editing, persistence, and export smoke are verified.
- Mermaid, AI scene objects, images, icons, and shape libraries coexist in one canvas scene.
- AI scene JSON validates safely before render/persistence.
- Existing command/job infrastructure and durable outbox patterns exist from prior product phases.

## Requirements Covered

- **STTC-01:** User can say or type commands such as “draw architecture from this discussion.”
- **STTC-02:** Command router detects canvas/diagram intent from transcript or typed command.
- **STTC-03:** System creates a canvas artifact job from meeting transcript/context.
- **STTC-04:** Frontend receives queued, processing, ready, and failed events for canvas artifact jobs.
- **STTC-05:** User can open the completed AI-generated canvas and edit it.
- **ARTC-04:** Failed canvas/artifact jobs surface failure in activity and canvas UI.

## Success Criteria

1. Typed and transcript-derived commands can express canvas/diagram intent.
2. Router classifies canvas/diagram intent safely and avoids false destructive actions.
3. Async job flow creates canvas artifact jobs using bounded meeting context.
4. Frontend shows queued, processing, ready, and failed states.
5. Completed canvas artifact opens in Khanect Canvas as editable scene.
6. Failed jobs surface honest failure in activity and canvas UI.
7. Existing manual/Mermaid/AI/image/library behavior remains green.

## Boundaries

- Keep AI generation bounded and CPU-safe; do not require live external provider if degraded mode is current.
- Do not change VPS/DNS/proxy/firewall/Caddy/Compose without explicit approval.
- Do not implement evidence links/regeneration; Phase 30.
- Do not implement smart layout/connectors; Phase 31.
- Do not implement review widgets; Phase 32.
- Do not implement full export/docs; Phase 33.
