# Code Context

## Files Retrieved
1. `.planning/REQUIREMENTS.md` (lines 1-55) - v1.1 scope; MEETUI-01..04 pending.
2. `.planning/ROADMAP.md` (lines 1-58) - Phase 12 success criteria and plan split.
3. `apps/api/core/models.py` (lines 30-184) - Meeting, transcript, artifact, idempotency, outbox, job, provider models.
4. `apps/api/core/serializers.py` (lines 53-111) - API payload shapes for meetings, transcripts, artifacts, jobs, events.
5. `apps/api/core/views.py` (lines 132-250) - workspace scoping, meeting CRUD/end/snapshot, transcript/artifact/job endpoints.
6. `apps/api/core/services.py` (lines 13-113) - event creation, transcript creation, artifact request/job creation.
7. `apps/api/core/consumers.py` (lines 13-43) - meeting WebSocket auth/connect/ping/event handling.
8. `apps/api/core/tasks.py` (lines 19-55) - artifact job status transitions and artifact.ready event.
9. `apps/api/core/urls.py` (lines 18-33) - REST routes.
10. `apps/api/core/routing.py` (lines 1-8) - WebSocket route.
11. `apps/api/config/asgi.py` (lines 1-18) - ASGI HTTP/WebSocket stack.
12. `apps/api/core/middleware.py` (lines 15-69) - Idempotency-Key replay/mismatch behavior.
13. `apps/api/config/settings.py` (lines 70-103) - in-memory Channels layer, Celery, DRF defaults.
14. `infra/docker/compose.local.yml` (lines 1-116) - local db/redis/api/worker/web services.
15. `apps/api/core/tests/test_auth_workspace.py` (lines 57-182) - auth/workspace/idempotency coverage already present.

## Key Code

### Phase 12 requirements
- `.planning/REQUIREMENTS.md` lines 15-20: MEETUI-01..04 require create/open/end meeting, manual transcript live updates, reconnect snapshot dedupe, timeline/activity/jobs/artifacts.
- `.planning/ROADMAP.md` lines 29-42: Phase 12 plans: meeting list/actions, transcript input/stream panel, activity feed/event reducer, job/artifact panels, browser smoke.

### REST endpoints
`apps/api/core/urls.py` lines 18-33:
- `GET/POST /api/meetings/`
- `GET/PATCH/DELETE /api/meetings/{id}/` from `ModelViewSet`
- `POST /api/meetings/{id}/end/`
- `GET /api/meetings/{id}/snapshot/`
- `GET/POST /api/transcript-segments/`
- `GET/POST /api/artifacts/`
- `GET /api/jobs/`, `GET /api/jobs/{id}/`
- `GET /api/provider-health/`

### Models and API shapes
- `Meeting` status values: `active`, `ended`, `archived` (`apps/api/core/models.py` lines 30-44).
- `TranscriptSegment`: meeting FK, speaker, text, source default `manual`, `start_ms`, `end_ms`, confidence, revision (`models.py` lines 47-64).
- `GeneratedArtifact`: kind `mermaid|chart|pptx`, status, content JSON, file path, error (`models.py` lines 97-112).
- `OutboxEvent`: workspace, aggregate type/id, event type, payload, published_at, attempts, last_error (`models.py` lines 132-144).
- `JobRun`: queued/running/succeeded/failed/dead_letter, provider, attempts, input/output/errors (`models.py` lines 147-167).
- Serializers expose same fields; meeting workspace read-only, transcript workspace/revision read-only, artifact status/content/file/error read-only, job/outbox read-only (`serializers.py` lines 53-111).

### Meeting list/create/end/snapshot
`apps/api/core/views.py` lines 132-250:
- `WorkspaceScopedViewSet.get_queryset()` filters any workspace-owned model by `workspace__owner=request.user`; optional `?workspace=` must be owned.
- `MeetingViewSet.perform_create()` saves under active workspace only.
- `MeetingViewSet.end()` sets status `ended`, `ended_at=timezone.now()`, returns meeting. No outbox event emitted.
- `MeetingViewSet.snapshot()` returns `{ meeting, segments, artifacts, events }`.
  - segments: same workspace+meeting, ordered `start_ms`, `created_at`, limit 500.
  - artifacts: same workspace+meeting, newest first, limit 50.
  - events: only `aggregate_type="meeting"` and `aggregate_id=meeting.id`, oldest first, limit 500.
  - Missing jobs in snapshot. Missing artifact events because artifact events use `aggregate_type="artifact"`, so snapshot omits `artifact.queued/ready`.

### Transcript create + event
`apps/api/core/views.py` lines 202-211:
- `TranscriptSegmentViewSet.perform_create()` requires active workspace, validates submitted `meeting` belongs to active workspace and owner, then calls service.

`apps/api/core/services.py` lines 24-36:
- `create_transcript_segment()` runs atomic create, then `emit_event()` with:
  - `aggregate_type="meeting"`
  - `aggregate_id=str(segment.meeting_id)`
  - `event_type="transcript.segment.created"`
  - payload `{ segment_id, text, speaker }`
- Payload lacks event id/created_at and full segment fields (`start_ms`, `end_ms`, `source`, `confidence`, `revision`). UI can fetch snapshot or hydrate from POST response.

### Outbox/events and realtime gap
`apps/api/core/services.py` lines 13-22:
- `emit_event()` only inserts `OutboxEvent`. No publish to channel layer.

Search found no `group_send`, no outbox worker, no `published_at` updater outside model/snapshot. Result:
- WebSocket connects, but transcript/artifact events will not stream live unless new publisher added.
- `published_at` stays null.
- No at-least-once outbox dispatch loop yet.

### WebSocket behavior
`apps/api/core/routing.py` lines 1-8:
- WS path: `/ws/meetings/<uuid:meeting_id>/`.

`apps/api/config/asgi.py` lines 1-18:
- `AllowedHostsOriginValidator(AuthMiddlewareStack(URLRouter(...)))`; session auth works if browser sends cookies.

`apps/api/core/consumers.py` lines 13-43:
- Connect allowed only if meeting exists under user-owned workspace.
- Group name: `meeting_{meeting_id}`.
- Sends initial `{ type: "connected", meeting_id }`.
- Receives `{type:"ping"}` and replies `{type:"pong"}`.
- `meeting_event()` sends `event["payload"]`.
- No snapshot-on-connect. Reconnect must call REST snapshot from frontend.
- Current channel layer is in-memory (`apps/api/config/settings.py` lines 70-75), okay local single-process, not multi-worker/VPS reliable.

### Job/artifact endpoints
`apps/api/core/views.py` lines 232-248:
- `POST /api/artifacts/` validates meeting in active workspace, saves artifact `queued`, calls `request_artifact()`.
- `GET /api/artifacts/?workspace=...` lists all artifacts in workspace, not filtered by meeting unless frontend client filters locally (no built-in `meeting` filter beyond default query ignored).
- `GET /api/jobs/` read-only; lists workspace jobs, not filtered by meeting except input contains `meeting_id`.

`apps/api/core/services.py` lines 79-102:
- `request_artifact()` creates `JobRun(job_type=f"artifact.{kind}", provider="local-template", input={artifact_id, meeting_id})`.
- Emits `artifact.queued` with `aggregate_type="artifact"`, not included by meeting snapshot.
- Calls Celery `generate_artifact.delay()`.

`apps/api/core/tasks.py` lines 19-55:
- Marks job running/succeeded/failed/dead_letter.
- Marks artifact ready/failed.
- Emits `artifact.ready` with `aggregate_type="artifact"`, also not in meeting snapshot.
- Failure path raises after status updates; no failure event emitted.

### Idempotency
`apps/api/core/middleware.py` lines 15-69:
- Mutating requests with `Idempotency-Key` scoped by authenticated user, active workspace, method, path.
- Same key+same body replays stored JSON response when saved.
- Same key+different body returns 409 `Idempotency-Key body mismatch`.
- Useful for meeting create, transcript submit, artifact request.

## Architecture

Backend data flow now:
1. Browser authenticates via Django session cookies; active workspace from session or `X-Workspace-Id`.
2. REST `MeetingViewSet` creates/list/ends meetings under active workspace.
3. REST transcript create validates meeting ownership, creates `TranscriptSegment`, inserts `OutboxEvent`.
4. REST artifact create validates meeting ownership, creates `GeneratedArtifact` + `JobRun`, inserts outbox event, queues Celery job.
5. Celery artifact task updates job/artifact and inserts ready event.
6. WebSocket only authenticates/subscribes/ping-pongs. No backend code currently bridges outbox events to `MeetingConsumer` group.
7. Snapshot endpoint is primary reconnect source. It returns meeting, segments, artifacts, meeting aggregate events. It omits jobs and artifact aggregate events, so MEETUI-04 needs either extra API calls or backend snapshot expansion.

## Start Here

Start in `apps/api/core/views.py` lines 171-248. It defines exact REST surface Phase 12 frontend must consume and exposes current snapshot gaps: no jobs in snapshot, no artifact events, no end-meeting outbox event.

## Likely Files To Change

Backend likely:
1. `apps/api/core/views.py`
   - Add meeting-filter support for artifacts/jobs or expand snapshot to include `jobs` and artifact events.
   - Emit outbox event on meeting end if activity feed must show end event.
   - Possibly add `last_event_id`/`after` query for snapshot/event resync dedupe.
2. `apps/api/core/services.py`
   - Add richer payloads for transcript events.
   - Add outbox publish helper or transaction `on_commit` bridge if live streaming is required immediately.
   - Consider meeting aggregate events for artifact queued/ready so meeting snapshot/activity sees them.
3. `apps/api/core/tasks.py`
   - Emit artifact failed/job status events.
   - If realtime bridge added, publish after state changes.
4. `apps/api/core/consumers.py`
   - Optional: send snapshot hint or accept client `last_event_id` only if backend owns resync. Current plan can keep REST snapshot on reconnect.
5. `apps/api/core/serializers.py`
   - Add snapshot serializer/schema only if backend response expands with jobs/events metadata.
6. `apps/api/core/models.py`
   - Likely no schema change needed for Phase 12. Add indexes only if event filtering by meeting/artifact grows.
7. `apps/api/config/settings.py`
   - Replace in-memory Channels with Redis channel layer before multi-process realtime. Needs `channels_redis` dependency.
8. `apps/api/core/tests/`
   - Add meeting snapshot, transcript event, websocket access, idempotent transcript/create tests.

Frontend likely (not deeply inspected):
- `apps/web/src/**` meeting dashboard/API client/WebSocket hook/reducer components.
- `apps/web/package.json` has no test script currently; browser smoke harness may need setup.

## Constraints, Risks, Open Questions

- MEETUI-02 live updates blocked backend-side: outbox rows not published to WebSocket groups.
- MEETUI-03 dedupe: event ids exist in snapshot, but live payload currently does not include outbox event id unless publisher sends full event. Frontend reducer should key by event `id`; backend publisher should send `OutboxEventSerializer` shape or include `id`.
- MEETUI-04 snapshot lacks jobs. Frontend can call `/api/jobs/` and filter `job.input.meeting_id`, but backend-side filter/snapshot is cleaner.
- Artifact events are artifact aggregate, not meeting aggregate; meeting activity feed will miss queued/ready in snapshot unless query broadened or duplicate meeting events emitted.
- End meeting does not emit event; activity feed will miss it unless frontend infers from meeting status or backend emits `meeting.ended`.
- In-memory channel layer not safe beyond single process; acceptable local, not reliable VPS.
- `GeneratedArtifactViewSet` and `JobRunViewSet` lack explicit meeting query filtering.

## Validation Commands

From repo root:
1. `docker compose -f infra/docker/compose.local.yml up -d db redis`
2. `cd apps/api && python manage.py migrate`
3. `cd apps/api && python manage.py test core.tests.test_auth_workspace`
4. `cd apps/api && pytest` if dev deps installed.
5. `cd apps/api && ruff check .` if dev deps installed.
6. `docker compose -f infra/docker/compose.local.yml up --build api worker web`
7. Manual smoke with session cookies:
   - `GET /api/auth/csrf/`
   - `POST /api/auth/login/`
   - `POST /api/meetings/` with `Idempotency-Key`
   - `POST /api/transcript-segments/`
   - `GET /api/meetings/{id}/snapshot/`
   - connect `ws://localhost:8000/ws/meetings/{id}/` with same session cookies, send `{"type":"ping"}` expect `{"type":"pong"}`.
