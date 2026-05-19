# Phase 30 Context: Transcript Evidence Links

**Milestone:** v1.3 Khanect Canvas  
**Depends on:** Phase 29 STT Command to Canvas  
**Requirements:** EVID-01, EVID-02, EVID-03, EVID-04  
**Status:** ready for implementation

## Goal

AI-created canvas objects should explain where they came from. Generated canvas objects need durable evidence/source references, object selection should reveal those references, links should jump to meeting context, selected object/region regeneration should use linked context, and missing evidence should be visible.

## Prior Phase Guarantees

- Canvas scenes persist editable manual, Mermaid, AI, image, icon/library, and generated canvas artifacts.
- Phase 29 command-to-canvas jobs produce deterministic/local generated canvas scenes from bounded meeting transcript context.
- Canvas artifact jobs have queued/processing/ready/failed lifecycle and completed scenes open in Khanect Canvas.
- Failed jobs surface honestly in activity and artifact UI.

## Requirements Covered

- **EVID-01:** AI-created canvas objects can link to transcript segments, agenda chunks, decisions, action items, or research results.
- **EVID-02:** User can select a canvas object and see its evidence/source references.
- **EVID-03:** User can regenerate a selected object or region using linked meeting context.
- **EVID-04:** UI warns when generated objects lack evidence.

## Success Criteria

1. Scene objects can store source refs to transcript segments, agenda chunks, decisions, action items, research results, or summaries.
2. Generated canvas artifacts from Phase 29 attach evidence refs to generated objects when source context exists.
3. Selecting an object shows evidence/source refs in a side panel.
4. Evidence links can jump/highlight relevant transcript/context where current meeting UI supports it.
5. Regenerate selected object/region uses linked context and preserves safe canvas schema.
6. Missing evidence is visible, not hidden.
7. Existing canvas artifact, manual canvas, Mermaid, AI scene, image, and library flows remain green.

## Boundaries

- Keep regeneration bounded and CPU-safe; no live external provider requirement.
- Do not implement smart layout/connectors/templates; Phase 31.
- Do not implement comments/stickies/voting/review widgets; Phase 32.
- Do not implement export/docs deliverables; Phase 33.
- Do not mark requirements complete unless verified by tests/QA.
- No VPS/DNS/proxy/firewall/Caddy/Compose changes.
