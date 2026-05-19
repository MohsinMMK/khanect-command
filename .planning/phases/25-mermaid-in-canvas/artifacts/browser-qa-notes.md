# Phase 25 Browser QA Evidence

Browser automation harness is not configured in this repo (no Playwright config/package). Manual browser QA could not be executed in this headless worker session.

Covered by executable UI tests instead:
- Open-in-canvas/source visibility: `apps/web/src/components/MeetingDashboard.test.tsx`, `apps/web/src/components/ArtifactPanel.test.tsx`, full `npm run test`.
- Valid Mermaid render: `apps/web/src/canvas/KhanectCanvasWorkspace.test.tsx` and `apps/web/src/canvas/mermaidToCanvas.test.ts`.
- Manual coexistence/persistence payload: `KhanectCanvasWorkspace.test.tsx` asserts manual element remains in merged saved scene.
- Invalid Mermaid safe failure: `KhanectCanvasWorkspace.test.tsx` asserts no save call on invalid source.

Commands passed:
- `cd apps/web && npm run test` — 10 files, 53 tests passed.
- `cd apps/web && npm run build` — passed.
- `cd apps/api && python manage.py check` — passed.

Targeted Django canvas tests attempted:
- `cd apps/api && python manage.py test core.tests.test_canvas_scenes` — blocked locally because configured PostgreSQL host `db` cannot resolve outside Compose.
