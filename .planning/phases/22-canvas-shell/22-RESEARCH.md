# Phase 22: Canvas Shell - Research

**Researched:** 2026-05-18  
**Status:** Complete  
**Phase:** 22-canvas-shell

## Research Question

Which canvas foundation best fits Phase 22 and the full Khanect Canvas v1.3 roadmap?

Phase 22 must deliver:
- Full-screen standalone Canvas reachable from global nav.
- Blank first-open canvas.
- Clean, technical IDE-feeling Khanect chrome.
- Minimal toolbar: select, shape, text, arrow, hand/pan.
- Right inspector placeholder.
- Mobile desktop-first/view-only warning.
- Research-first engine decision, prioritizing future feature support.

Future phases need:
- Scene persistence.
- Core shapes/arrows/text/free draw.
- Mermaid and AI scene objects in one canvas.
- Images and icons.
- STT/text command generated artifacts.
- Evidence metadata per object.
- Smart layout/connectors/templates.
- Comments/stickies/voting/widgets.
- Frames/slides and PNG/SVG/PPTX/Markdown exports.

## Sources Consulted

### Project sources
- `.planning/phases/22-canvas-shell/22-CONTEXT.md`
- `.planning/ROADMAP.md`
- `.planning/REQUIREMENTS.md`
- `.planning/STATE.md`
- `apps/web/package.json`
- `apps/web/src/main.tsx`
- `apps/web/src/components/MeetingDashboard.tsx`

### Library sources
- Excalidraw GitHub README and package README.
- Excalidraw package metadata for peer dependencies and license.
- tldraw GitHub README and package README.
- tldraw license/pricing docs via web research.
- React Flow / xyflow README and license search.
- Fabric.js README/docs/license search.
- React Konva README/docs/license search.

## Existing App Fit

Current frontend:
- React 19.2.6, React DOM 19.2.6.
- Vite 8.0.13, TypeScript 6.0.3.
- No obvious router package; `main.tsx` uses local state/hash/tab navigation.
- Existing `MeetingDashboard` composes transcript, activity, jobs, command, artifact, and agent panels.
- Global Canvas entry should likely be added in `main.tsx` as a new app tab/hash route first.
- Phase 22 can avoid backend changes because user selected standalone canvas without meeting context.

## Candidate Comparison

| Candidate | Strengths | Risks / Gaps | License / Production Fit | Fit |
|---|---|---|---|---|
| `@excalidraw/excalidraw` | Embeddable React component; MIT; supports infinite canvas, shapes, arrows, text, free draw, images, export APIs, scene data, libraries, Mermaid-related package dependency; peer deps support React 19. | Default UI resembles Excalidraw if not wrapped/customized; limited direct low-level control compared with custom renderer; need verify toolbar/custom UI hiding behavior in installed version. | MIT. Package peer deps include React `^17 || ^18 || ^19`. Good for current app. | **Best v1.3 fit** |
| `tldraw` | Very strong infinite canvas SDK; custom shapes/tools/bindings/UI; images/video; snapping; multiplayer path; AI-oriented primitives; broad device support. | Production use requires license key/commercial/trial under current SDK license; possible watermark/branding and pricing risk; dependency on paid licensing conflicts with free/open-first preference. | Not ideal for CPU/free-first MVP unless user approves license. | Strong technical fit, weaker business fit |
| React Flow / xyflow | Excellent node/edge graph UI; MIT; custom nodes/edges; minimap/controls/background; good for workflow/architecture diagrams. | Not true freeform whiteboard; weak for free draw, sticky review boards, image-heavy canvas, arbitrary mixed objects, hand-drawn drawing feel. Better for Phase 31 sub-feature than base engine. | MIT. Good library, but narrower domain. | Good adjunct, not base canvas |
| Fabric.js | MIT; mature object model for HTML5 canvas; serialization; SVG export; image and object interactions; high control. | Would require building toolbar, selection polish, text editing, connectors, collaboration semantics, export polish, accessibility, mobile behavior; much slower for v1.3. | MIT. Good if custom engine needed later. | Too much build burden now |
| React Konva / Konva | MIT; React canvas primitives; images; export via node APIs; high control and performance. | Even lower-level than Excalidraw/tldraw; would require building editor, tools, selection, connector logic, scene model, image handling, export UX. | MIT. Good for custom renderer pieces. | Too much build burden now |
| Fully custom | Max brand control and unique behavior. | Highest risk; duplicates years of editor work; likely delays all v1.3 phases. | License controlled by project. | Not recommended for v1.3 foundation |

## Key Findings

### Excalidraw

Excalidraw is exported as a React component and installed as `@excalidraw/excalidraw` with CSS import. It is MIT licensed and package metadata shows React peer dependency support for React 17, 18, and 19. Its feature set maps closely to Khanect Canvas foundation and future phases:

- Infinite canvas.
- Shapes, arrows, text, free draw, eraser.
- Image support.
- Library support.
- PNG/SVG/blob export utilities.
- Scene JSON style data model.
- Mermaid-related package dependency (`@excalidraw/mermaid-to-excalidraw`) appears in package metadata.

Main caution: default UI/chrome looks like Excalidraw. Khanect must wrap/customize it enough to satisfy distinct product design and avoid deceptive cloning. Keep license notices intact.

### tldraw

tldraw is technically excellent and probably best pure SDK for custom canvas products. It supports custom shapes/tools/bindings/UI, images/video, snapping, multiplayer, AI integrations, and broad device support. However current tldraw SDK production use requires a license key/commercial/trial. That conflicts with the project’s free/open-first default unless user explicitly approves paid/commercial licensing. Keep as future alternative if Excalidraw blocks advanced features.

### React Flow

React Flow is strong for node-edge workflows and graph diagrams. It is MIT and mature. It should not be the base Khanect Canvas because v1.3 needs freeform whiteboard, drawings, images, stickies, annotations, and mixed artifact objects. It may be useful later for auto-layout or graph-specific views/conversions.

### Fabric / Konva

Fabric and Konva are viable if Khanect later needs fully custom control. They are MIT and support canvas primitives/images/export. But they shift too much editor complexity into Khanect: selection, text editing, tool state, freehand, object model, connectors, keyboard shortcuts, exports, and mobile behavior. Not recommended for Phase 22 unless all higher-level engines fail.

## Recommendation

**Use Excalidraw as the preferred engine for Phase 22 planning, behind a Khanect Canvas adapter boundary.**

Rationale:
1. Best match to future features while staying open-source/MIT.
2. Works with current React 19 app per package peer deps.
3. Fast enough to get a real editable canvas shell in Phase 22.
4. Supports future phases better than React Flow/Fabric/Konva with less custom editor work.
5. Avoids tldraw production licensing risk.

Implementation should still preserve an adapter boundary:
- `KhanectCanvasShell` owns product chrome/layout.
- `CanvasEngineHost` wraps chosen engine.
- `CanvasSceneAdapter` later maps Khanect scene schema to engine scene.
- Do not leak engine-specific types across all app code in Phase 22.

## Phase 22 Planning Implications

### Build target

Phase 22 should create:
- Global nav item: **Canvas**.
- Full-screen standalone route/hash tab: likely `#canvas` or equivalent existing app-tab pattern.
- Blank canvas first-open state.
- Minimal technical IDE chrome.
- Minimal toolbar if engine supports it, or Khanect toolbar shell if toolbar customization needs later work.
- Right inspector placeholder.
- Desktop-first mobile warning.
- No backend persistence.
- No Mermaid/AI/image upload production workflows yet.

### Package work

Planner should verify locally before committing implementation:
- Install `@excalidraw/excalidraw` in `apps/web`.
- Import CSS: `@excalidraw/excalidraw/index.css`.
- Confirm Vite build with React 19.
- Confirm parent container has explicit non-zero height.
- Confirm default UI customization options enough for Phase 22 clean shell.

### Risk controls

- If Excalidraw import/build fails, fallback to a Phase 22 placeholder canvas plus documented blocker, or evaluate tldraw only if user approves licensing implications.
- If default Excalidraw toolbar cannot be minimized enough in Phase 22, keep Khanect chrome distinct and defer deeper toolbar replacement to Phase 24.
- Keep attribution/legal notices. Do not remove package license or source notices.

## Open Questions for Planner

1. Exact route mechanism: extend existing `AppTab` hash navigation or introduce router?
2. How much Excalidraw default UI can be hidden/customized in current package version without brittle CSS?
3. Should Phase 22 include a lightweight local-only scene reset button, or defer all state actions to Phase 23?
4. Should `Canvas` global nav appear even when logged out? Recommended: only within authenticated app workspace.

## Decision for Next Step

Proceed to Phase 22 planning with **Excalidraw as recommended engine**, but plan first task as a build/import spike. If spike fails, planner should branch to fallback evaluation before broader implementation.

---

*Phase: 22-canvas-shell*  
*Research completed: 2026-05-18*
