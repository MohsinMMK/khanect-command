# Phase 14 14-02 Worker Handoff

## Implemented

- Added durable `MeetingSummary` checkpoints with status/source/revision, summary text, key points, open questions, context refs, transcript range, model/error metadata.
- Added migration `apps/api/core/migrations/0004_meetingsummary.py`.
- Added summary prompt/RAG helpers in `apps/api/core/summaries.py`:
  - bounded latest transcript segments
  - bounded context retrieval
  - bounded prompt char limit
  - strict JSON parse with raw-text fallback
- Added `request_summary_update()` service:
  - locks meeting row to reduce duplicate queue races
  - creates `JobRun` + `MeetingSummary` before enqueue
  - emits `meeting.summary.queued`
  - enqueues `core.update_meeting_summary` on `llm` queue after commit
- Added transcript threshold auto-summary trigger via `SUMMARY_TRIGGER_SEGMENT_COUNT`.
- Added manual backend refresh endpoint: `POST /api/meetings/{id}/summary/`.
- Added `update_meeting_summary` Celery task:
  - validates job/summary match
  - checks Ollama circuit
  - calls existing `OllamaProvider`
  - retrieves context via existing retrieval
  - stores ready/failed summary honestly
  - emits `meeting.summary.updated` / `meeting.summary.failed`
- Added latest `summary` to meeting snapshot.
- Added frontend `MeetingSummary` type and reducer support for snapshot + queued/updated/failed live events with stale revision guard.
- Added focused backend tests in `apps/api/core/tests/test_summary_workflow.py`.
- Extended frontend reducer smoke for summary snapshot/live events/stale guard.

## Validation

Local:
- `python -m py_compile apps/api/core/models.py apps/api/core/serializers.py apps/api/core/services.py apps/api/core/tasks.py apps/api/core/views.py apps/api/core/summaries.py apps/api/config/settings.py apps/api/core/tests/test_summary_workflow.py apps/api/core/migrations/0004_meetingsummary.py` -> OK
- `cd apps/web && npm run test:phase12` -> OK
- `cd apps/web && npm run build` -> OK

VPS after explicit approval:
- Synced code to `/opt/khanect/infra/meeting-ai`.
- Backup created: `/opt/khanect/backups/meeting-ai-before-phase14-02-20260516-144401.tgz`.
- Rebuilt/recreated `api`, `worker`, `web`; ports remain localhost-bound.
- Migrated DB.
- `docker compose -f infra/docker/compose.prod.yml exec -T api python manage.py test core.tests.test_summary_workflow core.tests.test_provider_jobs core.tests.test_provider_foundation core.tests.test_meeting_dashboard -v 1 --noinput` -> OK, 25 tests
- `docker compose -f infra/docker/compose.prod.yml exec -T web npm run test:phase12` -> OK
- `python3 scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml` -> OK
- Final services healthy/private: API healthy on `127.0.0.1:8000`, web on `127.0.0.1:5173`, db/redis healthy, worker running.

## Subagents

- Used planner subagent for 14-02 plan. Context-builder subagent failed, parent continued with local context.
- Used reviewer fanout before VPS deploy; applied blockers:
  - actual summary range metadata updated from worker inputs
  - frontend stale summary guard
  - meeting row lock around summary queue creation
  - job/summary mismatch validation
  - CPU cap tests
  - circuit-open failure test
  - queued/failed frontend event tests
- Final focused reviewer returned no blockers.

## Recommended Next Step

Proceed to `14-03`: command job endpoint and queue.
