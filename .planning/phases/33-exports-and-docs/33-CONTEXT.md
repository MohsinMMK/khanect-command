# Phase 33 Context: Exports and Docs

**Milestone:** v1.3 Khanect Canvas  
**Depends on:** Phase 32 Review Widgets  
**Requirements:** EXPT-01, EXPT-02, EXPT-03, EXPT-04, EXPT-05  
**Status:** ready for implementation

## Goal

Canvas should become shareable deliverables. Users need named frames, frame-based presentation export, PNG/SVG canvas export, technical Markdown export with diagram and meeting context, and honest diagram-as-code sync warnings.

## Prior Phase Guarantees

- Canvas supports editable manual, Mermaid, AI scene, image, icon/library, command-generated, evidence-linked, smart-layout, connector, template, and review-widget objects.
- Scene JSON carries source metadata, evidence refs, review metadata, layout/template metadata, and files/appState.
- Existing tests cover save/load, generated artifacts, evidence, templates, review widgets, and preservation of metadata.

## Requirements Covered

- **EXPT-01:** User can create frames on canvas.
- **EXPT-02:** User can export frames as presentation slides.
- **EXPT-03:** User can export canvas to PNG and SVG.
- **EXPT-04:** User can export a technical Markdown document with diagram, decisions, action items, and sources.
- **EXPT-05:** User can keep Mermaid/source text synced where possible and see unsupported-sync warnings where not possible.

## Success Criteria

1. User can create named frames.
2. Frames export as presentation slides.
3. Canvas exports to PNG and SVG.
4. Technical Markdown export includes diagram, decisions, action items, and source references.
5. Mermaid/source sync shows supported updates and honest unsupported-sync warnings.
6. Export/doc metadata survives persistence and does not break existing canvas flows.
7. Existing canvas evidence, review, layout, template, library, image, Mermaid, and manual flows remain green.

## Boundaries

- Keep exports deterministic/local; do not require external SaaS or live provider.
- If true PPTX binary generation is not feasible in current dependencies, implement honest slides-ready export artifact with tests and document limitation; do not fake success.
- Do not mutate VPS/DNS/proxy/firewall/Caddy/Compose.
- Do not create releases or push.
