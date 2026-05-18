# Phase 22: Canvas Shell - Context

**Gathered:** 2026-05-18  
**Status:** Ready for planning

<domain>

## Phase Boundary

Phase 22 delivers the first Khanect Canvas shell: a meeting-linked, full-screen canvas workspace reachable from the existing web app. It should establish layout, navigation, engine-evaluation path, loading/error/empty states, and Khanect visual direction. It does not need durable scene persistence, backend artifact schema changes, Mermaid conversion, AI scene generation, image upload, STT command routing, evidence links, smart layout, comments, or export production behavior. Those belong to later phases.

</domain>

<decisions>

## Implementation Decisions

### Placement and Navigation
- **D-01:** Phase 22 should use a full-screen route/workspace first, not a small meeting tab and not only an artifact drawer.
- **D-02:** Phase 22 canvas does not require meeting context. Global Canvas can open as a standalone workspace first.
- **D-03:** Later phases will attach canvases to meetings/artifacts; Phase 22 should not block standalone canvas use.
- **D-04:** Current app does not use a dedicated router library. Planner may choose a minimal hash/location route approach consistent with existing `main.tsx`, or add routing only if justified.
- **D-05:** Primary entry should be global navigation, not only a meeting dashboard button or artifact action. Canvas should feel like a first-class workspace area in Khanect.
- **D-06:** Meeting dashboard may still expose secondary “Open Canvas” affordances later, but Phase 22 should anchor discovery in global nav.

### Canvas Chrome
- **D-07:** Phase 22 should prioritize a clean canvas, not the full meeting-aware multi-panel layout yet.
- **D-08:** First-open state should be a blank canvas with minimal Khanect header and a subtle prompt to start. Do not show a template chooser or meeting summary first.
- **D-09:** Chrome should be minimal but technical: Khanect identity, global Canvas context, back/navigation controls, status/placeholder controls, and room for future AI/source panels.
- **D-10:** Visual feel should lean **Technical IDE**: sharper panels, source/status affordances, engineering-tool confidence, but still spacious enough for canvas work.
- **D-11:** Phase 22 should show a minimal drawing toolbar immediately: select, shape, text, arrow, and hand/pan. Avoid full advanced toolbar in first shell.
- **D-12:** Phase 22 should include a collapsible right inspector placeholder for future source/export/status controls.
- **D-13:** On mobile, canvas should load with a view-only or desktop-first editing warning. Do not promise full mobile editing yet.
- **D-14:** Do not expose generic embedded-tool branding in user-facing app chrome. If an open-source engine is used, keep legal notices in repo/docs/package attribution as required.

### Engine Choice
- **D-15:** Do not lock engine in Phase 22 before research. Research must compare `@excalidraw/excalidraw`, `tldraw`, React Flow, and custom Fabric/Konva-style approaches against Khanect Canvas needs.
- **D-16:** Engine research must prioritize future feature support over fastest build or most unique UI. Critical future features: images, AI scene objects, Mermaid coexistence, exports, connectors, evidence metadata, frames/slides, and icon libraries.
- **D-17:** Phase 22 may implement a spike/prototype shell behind an abstraction if research supports it, but should avoid irreversible API coupling.
- **D-18:** Strong candidate remains Excalidraw engine because it supports freeform shapes, arrows, images, export, scene JSON, and hand-drawn diagrams, but this is not locked until Phase 22 research confirms package/version/licensing/build fit.

### Visual Direction
- **D-19:** Product should be named and framed as **Khanect Canvas**, an AI artifact workspace that can be standalone in Phase 22 and meeting-native in later phases.
- **D-20:** Inspiration mix is allowed: Excalidraw-like freeform drawing feel, draw.io diagram structure, Miro/FigJam review space, Eraser-style AI technical diagram flow.
- **D-21:** Phase 22 visual design should be distinct from Excalidraw screenshot: cleaner Khanect shell, technical IDE orientation, not deceptive copy of toolbar/chrome.

### Scope Discipline
- **D-22:** Phase 22 proves opening and interacting with a canvas surface. It should not attempt advanced features from phases 23-33.
- **D-23:** Canvas shell should include placeholders only for later panels: AI command, transcript evidence, artifact/source/export. Right inspector placeholder is the preferred placeholder.
- **D-24:** Backend changes should be avoided unless strictly needed for route context; persistence starts in Phase 23.

### the agent's Discretion
- Exact URL shape for the canvas route and how global nav syncs with existing hash/tab state.
- Whether initial Phase 22 prototype uses a lightweight placeholder canvas while engine research completes, or directly embeds the chosen engine after research.
- Exact responsive breakpoint behavior, as long as full-screen canvas works on desktop and degrades honestly on small screens.
- Exact loading skeleton, blank-canvas prompt copy, and technical IDE visual details.

</decisions>

<specifics>

## Specific Ideas

- User wants “Khanect Canvas with STT integrated” as the larger milestone, but STT integration is Phase 29, not Phase 22.
- User wants Mermaid and AI-generated scene objects to eventually work in the same canvas; this informs engine research, but implementation belongs to Phases 25-26.
- User wants images in the same canvas; this informs engine research, but implementation belongs to Phase 27.
- User wants all 12 advanced features eventually: smart layout, icon libraries, frames as slides, connector intelligence, comments, templates, sticky clustering, voting, AI diagram from STT/text, diagram-as-code sync, section widgets, and technical doc export. Phase 22 should not implement them, but must avoid engine decisions that obviously block them.
- First canvas impression should be blank canvas, global nav entry, clean technical IDE feel, minimal toolbar, right inspector placeholder, mobile desktop-first warning, and future-feature-oriented engine choice.

</specifics>

<canonical_refs>

## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Product and roadmap
- `.planning/PROJECT.md` - Current milestone, core value, constraints, and key decisions.
- `.planning/REQUIREMENTS.md` - v1.3 Khanect Canvas requirement IDs, especially CANV-01 and CANV-02.
- `.planning/ROADMAP.md` - Phase 22 boundary and success criteria.
- `.planning/STATE.md` - Current project state, deployment constraints, and session continuity.
- `docs/product/PRD.md` - Product principle: data first, events second, AI third, UI always honest.

### Frontend code
- `apps/web/src/main.tsx` - Current app shell, tab/hash navigation, selected meeting state, and `MeetingDashboard` integration.
- `apps/web/src/components/MeetingDashboard.tsx` - Meeting workflow entry point, transcript/artifact/command panels.
- `apps/web/src/components/ArtifactPanel.tsx` - Existing artifact UI patterns and download/copy behavior.
- `apps/web/src/components/TranscriptPanel.tsx` - Existing STT/audio/transcript UX context for later phases.
- `apps/web/src/components/CommandPanel.tsx` - Existing typed command UX context for later phases.
- `apps/web/package.json` - React/Vite/shadcn/Hugeicons dependency context and available scripts.

### Canvas engine research
- Excalidraw GitHub package docs: `@excalidraw/excalidraw` supports embeddable React component, CSS import, infinite canvas, shapes, arrows, images, scene JSON, and export. Research must verify current package fit before locking.
- tldraw, React Flow, Fabric/Konva/custom options need focused comparison before Phase 22 plan finalizes engine choice.

</canonical_refs>

<code_context>

## Existing Code Insights

### Reusable Assets
- `apps/web/src/main.tsx`: Main app state already tracks selected meeting and hash/tab navigation. Canvas route can likely integrate here first.
- `MeetingDashboard`: Existing meeting workflow component receives `meetingId`, updates meeting status, and composes transcript, command, job, activity, and artifact panels.
- `ArtifactPanel`: Existing artifact preview/download/copy patterns can influence later canvas artifact controls.
- `TranscriptPanel`: Existing microphone/audio chunk UX proves meeting transcript context exists, but Phase 22 should not wire STT.
- `CommandPanel`: Existing command examples/status display can later route canvas commands.
- `styles.css` / `index.css`: Existing visual system should be extended for Khanect Canvas shell.
- `lib/utils.ts`: `cn` helper available for component class composition.

### Established Patterns
- Frontend uses React + Vite + TypeScript.
- App currently uses internal state/hash/tab behavior rather than a visible router setup.
- Meeting state is REST snapshot + WebSocket/reducer driven in dashboard.
- UI must show degraded/failure states honestly.
- Existing app already uses Hugeicons/shadcn-style components and product-grade dashboard styling.

### Integration Points
- Add a global Canvas navigation entry in `main.tsx`; meeting dashboard entry can be secondary or deferred.
- Add full-screen standalone canvas workspace component under `apps/web/src/components` or a new `apps/web/src/canvas` area.
- Add tests for navigation/opening shell, empty state, and engine-placeholder rendering.
- Do not add backend persistence/API in Phase 22 unless planner proves route context requires it.

</code_context>

<deferred>

## Deferred Ideas

- Scene JSON persistence and versioning - Phase 23.
- Manual core drawing tool hardening - Phase 24.
- Mermaid source/render conversion - Phase 25.
- AI-generated structured canvas scene objects - Phase 26.
- Image upload/paste/drop and binary storage - Phase 27.
- Icon/shape libraries - Phase 28.
- STT/text command to canvas artifact workflow - Phase 29.
- Transcript evidence links and selected-region regeneration - Phase 30.
- Smart layout, tidy, connectors, templates - Phase 31.
- Comments, annotations, sticky clustering, voting, section widgets - Phase 32.
- Frames-as-slides, PPTX/PNG/SVG, Markdown export, diagram-as-code sync - Phase 33.

</deferred>

---

*Phase: 22-canvas-shell*  
*Context gathered: 2026-05-18*
