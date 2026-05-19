# TP-012 Phase 32 QA Evidence

## Automated verification

- `cd apps/web && npm run test` — PASS: 19 files, 111 tests. jsdom logged existing navigation-not-implemented messages during download-link simulations; tests passed.
- `cd apps/web && npm run build` — PASS: TypeScript build and Vite production build. Existing chunk-size warnings only.
- `cd apps/api && python manage.py check` — PASS: no issues.
- Targeted backend tests — not run; backend code not changed.

## Targeted coverage

- `reviewWidgets.test.ts` covers comments, annotations, sticky notes, deterministic classification, clustering scene index, section widgets, vote/priority metadata, and preservation of existing Khanect metadata/evidence refs.
- `KhanectCanvasWorkspace.test.tsx` covers selected-object review control wiring, scene replacement/save, and existing evidence/regeneration/layout/template/library regression paths.
- `smartLayout.test.ts` and `canvasTemplates.test.ts` continue covering metadata preservation through layout/tidy/templates.

## Manual QA notes from implementation review

- Comments/annotations: selected-object inspector inputs call JSON-safe scene transforms and preserve existing `customData.khanect` fields.
- Sticky notes: review panel creates portable rectangle + text sticky elements with `source: review_widget` and `review.kind: sticky`.
- Clustering: local deterministic token classifier updates sticky categories and scene-level `khanect.reviewWidgets.clustering` without external AI dependency.
- Votes/priority: inspector vote controls update selected object/sticky `review.votes` and enum priority.
- Section widgets: required Agenda, Decisions, Risks, Action Items, Open Questions, Parking Lot buttons create editable rectangle + text widgets and scene index entries.
- Persistence/regression: existing scene JSON save/load path stores review metadata; backend schema unchanged.
