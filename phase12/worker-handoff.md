# Phase 12 Worker Handoff

## Implemented

- Added meeting dashboard API client types/functions:
  - meetings list/create/end/snapshot
  - transcript segment create
  - artifact request/list
  - job list by meeting
  - idempotency keys for mutating dashboard actions
- Expanded backend snapshot to include:
  - meeting
  - transcript segments
  - artifacts
  - jobs
  - meeting/artifact outbox events
- Added Phase 12 local realtime bridge:
  - `emit_event()` serializes stable event envelopes
  - `transaction.on_commit()` publishes best-effort Channels group messages
  - WebSocket receives full event envelopes for reducer dedupe
- Added meeting activity events:
  - `transcript.segment.created`
  - `meeting.ended`
  - `artifact.queued`
  - `artifact.ready`
  - `artifact.failed`
- Added backend rules/tests:
  - ended meetings reject new transcript segments
  - cross-user snapshot/end/artifact access denied
  - snapshot includes artifacts/jobs/events
- Added frontend dashboard:
  - meeting list/create/open/end
  - transcript input and timeline
  - activity feed
  - job status panel
  - artifact request/list panel
  - WebSocket reconnect helper with snapshot resync
  - reducer with ID-based dedupe for snapshots/live events
- Updated release-gate smoke to cover Phase 12 dashboard flow.
- Updated GSD docs to mark Phase 12 complete and move focus to Phase 13.

## Changed Files

- `.planning/REQUIREMENTS.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `apps/api/core/services.py`
- `apps/api/core/tasks.py`
- `apps/api/core/views.py`
- `apps/api/core/tests/test_meeting_dashboard.py`
- `apps/web/src/api.ts`
- `apps/web/src/main.tsx`
- `apps/web/src/styles.css`
- `apps/web/src/meetingReducer.ts`
- `apps/web/src/meetingSocket.ts`
- `apps/web/src/components/MeetingList.tsx`
- `apps/web/src/components/MeetingDashboard.tsx`
- `apps/web/src/components/TranscriptPanel.tsx`
- `apps/web/src/components/ActivityFeed.tsx`
- `apps/web/src/components/JobStatusPanel.tsx`
- `apps/web/src/components/ArtifactPanel.tsx`
- `docs/implementation/release-gate.md`
- `scripts/release-gate-smoke.py`

## Validation

- `python -m py_compile apps/api/manage.py apps/api/config/*.py apps/api/core/*.py apps/api/core/tests/*.py` → OK
- `docker compose -f infra/docker/compose.local.yml config` → OK
- `docker compose -f infra/docker/compose.prod.yml config` → OK
- `docker compose -f infra/docker/compose.local.yml exec -T api python manage.py test core.tests.test_auth_workspace core.tests.test_meeting_dashboard -v 1` → OK, 13 tests passed
- `docker compose -f infra/docker/compose.local.yml exec -T api python manage.py makemigrations --check --dry-run` → OK, no changes detected
- `docker compose -f infra/docker/compose.local.yml exec -T web npm run build` → OK
- `python scripts/release-gate-smoke.py --compose-file infra/docker/compose.local.yml` → OK

Release-gate smoke evidence includes:

```json
{
  "meeting_dashboard": {
    "create": 201,
    "replay": 201,
    "same_meeting": true,
    "snapshot_meeting": true,
    "transcript_statuses": [201, 201],
    "unique_segments": 2,
    "segment_count": 2,
    "artifact_status": 201,
    "snapshot_artifacts": 1,
    "snapshot_jobs": 1,
    "event_types": ["artifact.queued", "artifact.ready", "transcript.segment.created"],
    "end": 200,
    "ended_status": "ended",
    "ended_segment": 400
  }
}
```

## Risks / Notes

- Phase 12 realtime bridge is best-effort and local/dev oriented. Durable multi-process outbox dispatcher and Redis channel layer remain future reliability work.
- In-memory Channels layer means API-process-local WebSocket publishing only. Snapshot resync remains source of truth.
- Artifact generation remains local-template only. No real STT/Ollama/SearXNG work was added.
- Frontend has build validation and release-gate smoke, but no browser automation framework yet.

## Recommended Next Step

Run Phase 12 fresh-context review, apply accepted fixes if any, then commit/push and proceed to Phase 13 Real CPU Provider Integrations.
