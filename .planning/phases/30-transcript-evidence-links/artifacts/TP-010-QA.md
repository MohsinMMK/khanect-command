# TP-010 Phase 30 QA Evidence

Date: 2026-05-19

## Automated checks

- `cd apps/web && npm run test` — PASS, 16 files, 94 tests.
- `cd apps/web && npm run build` — PASS, TypeScript build and Vite production build completed; chunk-size warnings only.
- `cd apps/api && python manage.py check` — PASS, no issues.
- Initial backend targeted test with default `POSTGRES_HOST=db` failed locally because host `db` was not resolvable outside Docker.
- Initial backend targeted retry against `127.0.0.1` reached Postgres but failed on Redis hostname `redis` for Celery result backend.
- `cd apps/api && POSTGRES_HOST=127.0.0.1 POSTGRES_PORT=5432 CELERY_BROKER_URL=memory:// CELERY_RESULT_BACKEND=cache+memory:// python manage.py test core.tests.test_canvas_scenes core.tests.test_command_workflow --keepdb` — PASS, 14 tests.

## Functional QA coverage

- Evidence refs: backend canvas artifact generator attaches `customData.khanect.evidenceRefs[]` and scene-level `khanect.evidence` index; backend tests cover generated refs.
- Selected panel: canvas engine reports selected element summaries; workspace passes them into inspector; web tests cover selected evidence rendering.
- Missing-evidence warning: generated selected objects with no evidence show visible warning; web tests cover warning.
- Evidence navigation: inspector transcript-source button stores target and opens meetings; TranscriptPanel highlights/scolls matching segment; web tests cover both sides.
- Regeneration: selected generated label regenerates bounded text from linked snippet, preserves manual elements, and invalid context avoids mutation; web tests cover success and invalid-context paths.
- Existing canvas artifact flow: backend command/canvas artifact tests pass; web canvas workspace tests pass.
