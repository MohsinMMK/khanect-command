# Phase 32 Context: Review Widgets

**Milestone:** v1.3 Khanect Canvas  
**Depends on:** Phase 31 Smart Layout and Connectors  
**Requirements:** REVW-01, REVW-02, REVW-03, REVW-04, REVW-05  
**Status:** ready for implementation

## Goal

Canvas should support meeting review and prioritization workflows. Users need comments/annotations, sticky notes, sticky clustering into meeting themes, voting/prioritization, and persistent section widgets for common meeting review categories.

## Prior Phase Guarantees

- Canvas supports editable manual, Mermaid, AI scene, image, icon/library, command-generated, evidence-linked, smart-layout, connector, and template objects.
- Scene JSON supports source metadata and evidence refs.
- Layout/tidy/template operations preserve IDs, metadata, and evidence refs.
- Existing generated canvas artifact flow opens editable scenes and shows failures honestly.

## Requirements Covered

- **REVW-01:** User can add comments and annotations to canvas objects.
- **REVW-02:** User can add sticky notes.
- **REVW-03:** AI can cluster sticky notes into themes such as decisions, risks, actions, and open questions.
- **REVW-04:** User can vote or prioritize objects/stickies.
- **REVW-05:** User can add section widgets: Agenda, Decisions, Risks, Action Items, Open Questions, and Parking Lot.

## Success Criteria

1. User can add comments and annotations to objects.
2. User can add sticky notes.
3. AI/local deterministic clustering can group stickies into decisions, risks, actions, themes, and open questions.
4. User can vote/prioritize objects or stickies.
5. Section widgets persist for Agenda, Decisions, Risks, Action Items, Open Questions, and Parking Lot.
6. Review metadata survives save/load, layout/tidy, and export-ready scene serialization.
7. Existing canvas evidence, connector, template, library, image, Mermaid, and manual flows remain green.

## Boundaries

- Use deterministic/local clustering; do not require live external AI provider.
- Do not implement Phase 33 export/docs deliverables.
- Preserve existing scene schema compatibility.
- Do not require real-time multiplayer review sync.
- No VPS/DNS/proxy/firewall/Caddy/Compose changes.
