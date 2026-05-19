# Roadmap: v1.3 Khanect Canvas

*Roadmap initialized: 2026-05-18 for Khanect Canvas: AI Canvas Artifact Panel.*

## Overview

v1.3 turns Khanect Command from a meeting dashboard with generated artifacts into a meeting-aware AI canvas. Users should be able to speak or type a command, generate editable diagrams from transcript/context, mix Mermaid and AI scene objects in one canvas, add images/icons, link objects to evidence, and export deliverables.

Build order is intentionally detailed. Each phase ships one layer that can be tested before the next feature depends on it.

## Phases

- [x] **Phase 22: Canvas Shell** - Add meeting-integrated Khanect Canvas surface and branded app chrome. (completed 2026-05-18)
- [x] **Phase 23: Scene Persistence** - Save/load scene JSON and attach scenes to meeting artifacts. (completed 2026-05-18)
- [x] **Phase 24: Core Drawing Tools** - Enable reliable manual shapes, text, arrows, free draw, eraser, and basic export smoke. (completed 2026-05-19)
- [x] **Phase 25: Mermaid in Canvas** - Store Mermaid source and render supported diagrams into editable canvas objects. (verified 2026-05-19)
- [x] **Phase 26: AI Scene Objects** - Generate validated structured canvas JSON and render it into the same canvas model. (verified 2026-05-19)
- [x] **Phase 27: Images in Canvas** - Upload, paste, drag/drop, persist, validate, and export images inside canvas scenes. (verified 2026-05-19)
- [x] **Phase 28: Icons and Shape Libraries** - Add Khanect technical icon/shape libraries and AI semantic icon placement. (verified 2026-05-19)
- [x] **Phase 29: STT Command to Canvas** - Route voice/text diagram commands to async canvas artifact generation. (verified 2026-05-19)
- [x] **Phase 30: Transcript Evidence Links** - Link canvas objects to transcript/context sources and support selected-region regeneration. (verified 2026-05-19)
- [x] **Phase 31: Smart Layout and Connectors** - Add auto-layout, tidy, snapping, and connector intelligence. (verified 2026-05-20)
- [x] **Phase 32: Review Widgets** - Add comments, annotations, sticky clustering, voting, and section widgets. (verified 2026-05-20)
- [x] **Phase 33: Exports and Docs** - Add frames-as-slides, honest slides-ready Markdown/PNG/SVG, technical Markdown export, and diagram-as-code sync warnings. (verified 2026-05-20)

## Phase Details

### Phase 22: Canvas Shell
**Goal**: User can open a Khanect-branded editable canvas from a meeting.  
**Depends on**: v1.2 production beta.  
**Requirements**: CANV-01, CANV-02.  
**UI hint**: yes.  
**Success Criteria**:
1. Meeting dashboard exposes a clear Khanect Canvas entry point.
2. Canvas area loads in-app with meeting-aware header/panels.
3. Canvas pan/zoom/edit base works in browser.
4. User-facing chrome is Khanect-branded and does not present generic embedded-tool identity.
5. Loading, empty, and error states are honest.

### Phase 23: Scene Persistence
**Goal**: Canvas scenes survive refresh and can attach to artifacts.  
**Depends on**: Phase 22.  
**Requirements**: CANV-04, CANV-05, ARTC-01, ARTC-03.  
**UI hint**: yes.  
**Success Criteria**:
1. Backend stores scene JSON, source type, version, status, and errors.
2. Frontend loads a saved scene from an artifact/meeting.
3. Debounced save updates scene without losing objects.
4. Save status shows saving/saved/failed/conflict.
5. Refresh preserves drawn content.

### Phase 24: Core Drawing Tools
**Goal**: User can manually create and edit basic diagrams before AI features.  
**Depends on**: Phase 23.  
**Requirements**: CANV-03, CANV-05.  
**UI hint**: yes.  
**Success Criteria**:
1. User can create rectangles, diamonds, ellipses, lines, arrows, text, and freehand marks.
2. User can select, move, resize, delete, undo, redo, and erase.
3. Clear-canvas action requires confirmation.
4. Basic PNG/SVG export smoke works for manual scenes.
5. Keyboard shortcut guidance is available.

### Phase 25: Mermaid in Canvas
**Goal**: Mermaid artifacts open as editable canvas objects while keeping source text.  
**Depends on**: Phase 24.  
**Requirements**: MIXD-01, MIXD-02, MIXD-04, MIXD-05, ARTC-02.  
**UI hint**: yes.  
**Status**: Verified 2026-05-19. Manual browser screenshots unavailable in headless worker; automated UI tests cover source, render, coexistence, persistence payload, and invalid failure.  
**Success Criteria**:
1. Mermaid source is stored and visible beside canvas.
2. Supported Mermaid flowcharts render into editable canvas nodes/connectors.
3. Mermaid output and manually added objects coexist in one scene.
4. Invalid Mermaid shows a recoverable error and does not corrupt scene.
5. Original Mermaid remains available as source/fallback.

### Phase 26: AI Scene Objects
**Goal**: AI can create structured editable canvas objects directly.  
**Depends on**: Phase 25.  
**Requirements**: MIXD-03, MIXD-04, MIXD-05, ARTC-03.  
**UI hint**: yes.  
**Status**: Verified 2026-05-19. Frontend validates bounded AI scene JSON before render/save; automated tests cover valid render, invalid safe failure, pending edits, metadata, and manual/Mermaid/AI coexistence.  
**Success Criteria**:
1. AI scene schema defines allowed elements and metadata.
2. Frontend validates AI scene JSON before rendering/persistence.
3. Valid AI scenes render as editable canvas elements.
4. Invalid AI JSON fails safely without corrupting saved scene.
5. Mermaid-sourced and AI-sourced objects can coexist in one artifact.

### Phase 27: Images in Canvas
**Goal**: Images are first-class canvas elements.  
**Depends on**: Phase 26.  
**Requirements**: MEDI-01, MEDI-02, MEDI-03.  
**UI hint**: yes.  
**Status**: Verified 2026-05-19. Frontend validates image type, size, dimensions, and decode failures; automated tests cover upload/paste/drop command paths, unsupported drop safety, persistence files, exports with images, and manual/Mermaid/AI regression.  
**Success Criteria**:
1. User can upload, paste, or drag/drop images into canvas.
2. Frontend validates file type, size, and dimensions before storage/render.
3. Image binary metadata is linked to scene elements.
4. Images persist after refresh.
5. PNG/SVG export includes images or clearly reports unsupported cases.

### Phase 28: Icons and Shape Libraries
**Goal**: Khanect Canvas supports technical diagrams with reusable icons and shapes.  
**Depends on**: Phase 27.  
**Requirements**: LIBR-01, LIBR-02, DIAG-05.  
**UI hint**: yes.  
**Status**: Verified 2026-05-19. First-party bounded technical library supports user insert/search and AI semantic icon placement with safe fallback; automated tests cover persistence/export metadata and regression preservation.  
**Success Criteria**:
1. User can search and insert technical icons/shapes.
2. Libraries include users, client, API, database, queue, cache, worker, AI model, search, storage, server/cloud.
3. AI scene schema can request icons by semantic name.
4. Missing icons fall back safely.
5. Inserted icons persist and export with scene.

### Phase 29: STT Command to Canvas
**Goal**: Voice or typed commands create AI canvas artifacts from meeting context.  
**Depends on**: Phase 28.  
**Requirements**: STTC-01, STTC-02, STTC-03, STTC-04, STTC-05, ARTC-04.  
**UI hint**: yes.  
**Status**: Verified 2026-05-19. Typed and transcript-invoked canvas commands create bounded local canvas artifact jobs; UI surfaces queued/processing/ready/failed and opens ready scenes directly.  
**Success Criteria**:
1. Command router detects canvas/diagram intents from typed commands and transcript-derived commands.
2. Async workflow creates a canvas artifact job using recent transcript/context.
3. Job states are queued, processing, ready, or failed.
4. Frontend receives activity/artifact updates and offers open-in-canvas.
5. Completed artifact opens as editable canvas.

### Phase 30: Transcript Evidence Links
**Goal**: AI-created objects can explain where they came from.  
**Depends on**: Phase 29.  
**Requirements**: EVID-01, EVID-02, EVID-03, EVID-04.  
**UI hint**: yes.  
**Status**: Verified 2026-05-19. Generated canvas artifacts attach transcript evidence refs, selected objects show evidence/missing-evidence state, transcript links highlight source segments where supported, and selected generated labels can regenerate deterministically from linked context.  
**Success Criteria**:
1. Scene objects can store source refs to transcript segments, agenda chunks, decisions, action items, research results, or summaries.
2. Selecting an object shows evidence in a side panel.
3. Evidence links can jump to relevant transcript/context.
4. Regenerate selected object/region uses linked context.
5. Missing evidence is visible, not hidden.

### Phase 31: Smart Layout and Connectors
**Goal**: Generated diagrams can be cleaned and edited without breaking relationships.  
**Depends on**: Phase 30.  
**Requirements**: DIAG-01, DIAG-02, DIAG-03, DIAG-04, DIAG-05.  
**UI hint**: yes.  
**Status**: Verified 2026-05-20. Smart layout/tidy controls, attached connector metadata, editable starter templates, metadata preservation, and Phase 28 library regression are covered by automated tests, build, backend check, and QA notes.  
**Success Criteria**:
1. User can run auto-layout for left-to-right and top-down diagrams.
2. Tidy command improves spacing/alignment without deleting content.
3. Connectors attach to shapes and stay attached when shapes move.
4. Templates exist for architecture, flowchart, swimlane, roadmap, decision tree, and action board.
5. Manual edits are preserved where possible.

### Phase 32: Review Widgets
**Goal**: Canvas supports meeting review and prioritization workflows.  
**Depends on**: Phase 31.  
**Requirements**: REVW-01, REVW-02, REVW-03, REVW-04, REVW-05.  
**UI hint**: yes.  
**Status**: Verified 2026-05-20. Comments/annotations, sticky notes, deterministic/local clustering, votes/priority, section widgets, persistence, and regression coverage are verified by automated tests, build, backend check, QA notes, and reviewer checks.  
**Success Criteria**:
1. User can add comments and annotations to objects.
2. User can add sticky notes.
3. AI can cluster stickies into decisions, risks, actions, themes, and open questions.
4. User can vote/prioritize objects or stickies.
5. Section widgets persist for Agenda, Decisions, Risks, Action Items, Open Questions, and Parking Lot.

### Phase 33: Exports and Docs
**Goal**: Canvas becomes shareable deliverables.  
**Depends on**: Phase 32.  
**Requirements**: EXPT-01, EXPT-02, EXPT-03, EXPT-04, EXPT-05.  
**UI hint**: yes.  
**Success Criteria**:
1. User can create named frames.
2. Frames export as presentation slides.
3. Canvas exports to PNG and SVG.
4. Technical Markdown export includes diagram, decisions, action items, and source references.
5. Mermaid/source sync shows supported updates and honest unsupported-sync warnings.

## Feature Coverage

| Feature | Phase | Status |
|---|---|---|
| Smart diagram auto-layout | Phase 31 | Complete |
| Shape/icon libraries | Phase 28 / 31 | Complete — Phase 28 libraries verified; Phase 31 templates/connectors verified |
| Frames as slides | Phase 33 | Complete — verified as honest local slides-ready Markdown export; PPTX binary not claimed |
| Connector intelligence | Phase 31 | Complete |
| Comments + annotations | Phase 32 | Complete |
| Templates | Phase 31 | Complete |
| Sticky-note clustering | Phase 32 | Complete |
| Voting / prioritization | Phase 32 | Complete |
| AI diagram from text/STT | Phase 29 | Complete |
| Transcript evidence links | Phase 30 | Complete |
| Diagram-as-code sync | Phase 33 | Complete — supported Mermaid render path plus visible unsupported reverse-sync warning |
| Section widgets | Phase 32 | Complete |
| Technical doc export | Phase 33 | Complete |

## Post-Milestone Focus

- Validate limited beta users can generate, edit, and export canvases from real meetings.
- Decide whether to keep Excalidraw engine, swap engine, or build custom renderer after v1.3 evidence.
- Consider multiplayer collaboration only after single-user canvas workflows are stable.
