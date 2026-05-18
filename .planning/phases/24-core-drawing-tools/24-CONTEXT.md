# Phase 24 Context: Core Drawing Tools

**Milestone:** v1.3 Khanect Canvas  
**Depends on:** Phase 22 Canvas Shell, Phase 23 Scene Persistence  
**Requirements:** CANV-03, CANV-05  
**Status:** ready for implementation

## Goal

Make Khanect Canvas useful as a manual diagram editor before Mermaid/AI features land.

Users must be able to create and edit basic diagram objects, understand available shortcuts, clear canvas safely, and smoke-test exports without regressing persistence or save-state honesty.

## Prior Phase Guarantees

- Phase 22: meeting-integrated Khanect Canvas route/chrome exists.
- Phase 23: scene JSON persists, refresh preserves objects, save states are honest, canvas scene can attach to meeting artifacts.
- Current canvas engine: Excalidraw behind Khanect adapter boundary.
- Required Excalidraw license/attribution must remain intact.

## Requirements Covered

- **CANV-03:** User can create and edit basic diagram objects: shapes, text, arrows, lines, freehand marks, and eraser actions.
- **CANV-05:** User sees honest save state: saving, saved, failed, and conflict/error.

## Success Criteria

1. User can create rectangles, diamonds, ellipses, lines, arrows, text, and freehand marks.
2. User can select, move, resize, delete, undo, redo, and erase.
3. Clear-canvas action requires confirmation.
4. Basic PNG/SVG export smoke works for manual scenes, or unsupported cases are surfaced honestly.
5. Keyboard shortcut guidance is available.
6. Existing persistence/save-state tests remain green.

## Boundaries

- Do not implement Mermaid conversion; Phase 25.
- Do not implement AI scene generation; Phase 26.
- Do not implement image upload; Phase 27.
- Do not change public VPS/DNS/proxy/firewall/Caddy/Compose without explicit approval.
- Keep CPU-heavy jobs serialized.
