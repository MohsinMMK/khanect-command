# Requirements: v1.3 Khanect Canvas

**Defined:** 2026-05-18  
**Core Value:** Never lose meeting context; turn meetings into reliable searchable decisions, actions, research, and artifacts.

## v1.3 Requirements

### Canvas Foundation

- [x] **CANV-01**: User can open a Khanect Canvas surface from a meeting without leaving the meeting workflow.
- [x] **CANV-02**: User sees Khanect-branded canvas chrome with meeting-aware panels instead of generic embedded-tool branding.
- [x] **CANV-03**: User can create and edit basic diagram objects: shapes, text, arrows, lines, freehand marks, and eraser actions.
- [x] **CANV-04**: User can save, reload, and refresh a canvas scene without losing objects.
- [x] **CANV-05**: User sees honest save state: saving, saved, failed, and conflict/error.

### Artifact Integration

- [x] **ARTC-01**: User can attach a canvas scene to a meeting artifact.
- [x] **ARTC-02**: User can open a generated artifact directly in Khanect Canvas.
- [x] **ARTC-03**: System stores source type, source text, scene JSON, version, status, and error metadata for canvas artifacts.
- [ ] **ARTC-04**: Failed canvas/artifact jobs surface failure in activity and canvas UI.

### Mixed Diagram Sources

- [x] **MIXD-01**: Mermaid source can be stored beside the canvas scene.
- [x] **MIXD-02**: User can render supported Mermaid diagrams into editable canvas objects.
- [x] **MIXD-03**: AI can generate structured canvas objects directly, not only Mermaid text.
- [x] **MIXD-04**: Mermaid-generated objects and AI-generated objects can coexist in the same editable canvas.
- [x] **MIXD-05**: Invalid Mermaid or invalid AI scene JSON fails safely without corrupting the saved scene.

### Media and Libraries

- [x] **MEDI-01**: User can upload, paste, or drag/drop images into the canvas.
- [x] **MEDI-02**: Image files are validated for type, size, and dimensions before storage.
- [x] **MEDI-03**: Canvas images persist across refresh and appear in exports.
- [x] **LIBR-01**: User can add icons and shapes from Khanect technical libraries.
- [x] **LIBR-02**: AI can request library icons by semantic name with safe fallback when missing.

### STT and AI Command Flow

- [ ] **STTC-01**: User can say or type commands such as “draw architecture from this discussion.”
- [ ] **STTC-02**: Command router detects canvas/diagram intent from transcript or typed command.
- [ ] **STTC-03**: System creates a canvas artifact job from meeting transcript/context.
- [ ] **STTC-04**: Frontend receives queued, processing, ready, and failed events for canvas artifact jobs.
- [ ] **STTC-05**: User can open the completed AI-generated canvas and edit it.

### Evidence and Regeneration

- [ ] **EVID-01**: AI-created canvas objects can link to transcript segments, agenda chunks, decisions, action items, or research results.
- [ ] **EVID-02**: User can select a canvas object and see its evidence/source references.
- [ ] **EVID-03**: User can regenerate a selected object or region using linked meeting context.
- [ ] **EVID-04**: UI warns when generated objects lack evidence.

### Diagram Power Tools

- [ ] **DIAG-01**: User can run smart auto-layout on AI-generated diagrams.
- [ ] **DIAG-02**: User can tidy a diagram without deleting content.
- [ ] **DIAG-03**: Connectors attach to shapes and remain attached when shapes move.
- [ ] **DIAG-04**: User can choose templates such as architecture, flowchart, swimlane, roadmap, decision tree, and action board.
- [x] **DIAG-05**: User can use shape/icon libraries for architecture and workflow diagrams.

### Review Widgets

- [ ] **REVW-01**: User can add comments and annotations to canvas objects.
- [ ] **REVW-02**: User can add sticky notes.
- [ ] **REVW-03**: AI can cluster sticky notes into themes such as decisions, risks, actions, and open questions.
- [ ] **REVW-04**: User can vote or prioritize objects/stickies.
- [ ] **REVW-05**: User can add section widgets: Agenda, Decisions, Risks, Action Items, Open Questions, and Parking Lot.

### Exports and Docs

- [ ] **EXPT-01**: User can create frames on canvas.
- [ ] **EXPT-02**: User can export frames as presentation slides.
- [ ] **EXPT-03**: User can export canvas to PNG and SVG.
- [ ] **EXPT-04**: User can export a technical Markdown document with diagram, decisions, action items, and sources.
- [ ] **EXPT-05**: User can keep Mermaid/source text synced where possible and see unsupported-sync warnings where not possible.

## v1.4+ Deferred

- Real-time multiplayer cursor collaboration.
- External whiteboard imports from Miro, FigJam, draw.io, or Eraser.
- Public sharing links for canvases.
- Mobile-native canvas editing.
- Enterprise permissions beyond existing workspace membership model.

## Out of Scope

| Feature | Reason |
|---|---|
| Exact Excalidraw clone or deceptive rebrand | Khanect Canvas may use legal open-source packages, but must keep required license notices and distinct product design. |
| GPU-scale image generation | Current VPS is CPU-only; canvas can hold images, but heavy generation is deferred. |
| Unbounded AI canvas generation | CPU-only beta requires bounded jobs, timeouts, provider health, and visible degraded states. |
| Public VPS/DNS/proxy/firewall changes | Already public; further infra mutations require explicit approval. |

## Traceability

| Requirement Area | Planned Phase | Status |
|---|---|---|
| CANV | Phase 22-24 | Complete |
| ARTC | Phase 23-25 | Partial — ARTC-01/02/03 complete; ARTC-04 pending |
| MIXD | Phase 25-26 | Partial — Mermaid source/render complete; AI scene coexistence/failure pending |
| MEDI | Phase 27 | Complete |
| LIBR | Phase 28 | Complete |
| STTC | Phase 29 | Pending |
| EVID | Phase 30 | Pending |
| DIAG | Phase 28 / 31 | Partial — DIAG-05 shape/icon libraries complete; DIAG-01/02/03/04 pending |
| REVW | Phase 32 | Pending |
| EXPT | Phase 33 | Pending |

**Coverage:** v1.3 requirement groups: 10. Planned groups: 10. Unmapped: 0 ✓

---
*Requirements defined: 2026-05-18*  
*Last updated: 2026-05-19 after Phase 28 Icons and Shape Libraries verification*
