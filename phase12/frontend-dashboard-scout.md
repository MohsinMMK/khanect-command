# Code Context

## Files Retrieved
1. `.planning/REQUIREMENTS.md` (lines 1-57) - v1.1 scope; Phase 12 MEETUI requirements.
2. `.planning/ROADMAP.md` (lines 1-75) - Phase 12 plans and success criteria.
3. `apps/web/src/api.ts` (lines 1-77) - current frontend API layer; auth/workspace only.
4. `apps/web/src/main.tsx` (lines 1-190) - current single-file React app; auth/workspace UI only.
5. `apps/web/src/styles.css` (lines 1-211) - current layout/panel/card styles.
6. `apps/api/core/models.py` (lines 30-168) - Meeting, TranscriptSegment, GeneratedArtifact, OutboxEvent, JobRun models.
7. `apps/api/core/serializers.py` (lines 53-111) - API response shapes for meeting UX.
8. `apps/api/core/views.py` (lines 29-136, 171-252) - workspace scoping, meeting endpoints, snapshot, transcript/artifact/job endpoints.
9. `apps/api/core/services.py` (lines 13-33, 77-96) - outbox events for transcript and artifact requests.
10. `apps/api/core/tasks.py` (lines 13-52) - artifact job state changes and ready event.
11. `apps/api/core/consumers.py` (lines 11-43) - meeting WebSocket auth and event receiver.
12. `apps/api/core/urls.py` (lines 20-35) - route names under `/api/`.
13. `apps/web/package.json` (lines 1-21) - build scripts/deps.
14. `apps/web/vite.config.ts` (lines 1-14) - `/api` and `/ws` dev proxy.
15. `infra/docker/compose.local.yml` (lines 1-111) - local validation stack services.

## Key Code

Phase 12 target:
- `MEETUI-01`: create/open/end meetings.
- `MEETUI-02`: submit transcript text manually and see live updates.
- `MEETUI-03`: WebSocket reconnect resyncs meeting snapshot without duplicate events.
- `MEETUI-04`: timeline, activity feed, job status, artifact list.

Current frontend state:
```ts
// apps/web/src/api.ts:23-43
async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = options.method?.toUpperCase() ?? 'GET';
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) headers.set('Content-Type', 'application/json');
  if (!['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(method)) headers.set('X-CSRFToken', csrfToken());
  ... credentials: 'include'
}
```
Good base for all new meeting calls. Need add `Idempotency-Key` for mutating calls.

Need add frontend types:
```ts
Meeting = { id, workspace, title, status, started_at, ended_at, created_at, updated_at }
TranscriptSegment = { id, workspace, meeting, speaker, text, source, start_ms, end_ms, confidence, revision, created_at }
GeneratedArtifact = { id, workspace, meeting, kind, title, status, content_json, file_path, error_message, created_at }
JobRun = { id, workspace, job_type, status, provider, attempts, max_attempts, input, output, last_error, created_at, updated_at }
OutboxEvent = { id, workspace, aggregate_type, aggregate_id, event_type, payload, published_at, created_at }
MeetingSnapshot = { meeting, segments, artifacts, events }
```
Source shapes: `apps/api/core/serializers.py:53-111`.

Endpoints available:
- `GET /api/meetings/`
- `POST /api/meetings/` body `{ title }`
- `POST /api/meetings/{id}/end/`
- `GET /api/meetings/{id}/snapshot/`
- `POST /api/transcript-segments/` body `{ meeting, speaker, text, source?, start_ms?, end_ms? }`
- `GET /api/transcript-segments/?workspace={id}` returns workspace list, not meeting-filtered unless backend extended.
- `POST /api/artifacts/` body `{ meeting, kind, title }`
- `GET /api/artifacts/?workspace={id}` workspace list.
- `GET /api/jobs/?workspace={id}` workspace list.

Relevant backend snippets:
```py
# apps/api/core/views.py:171-187
class MeetingViewSet(WorkspaceScopedViewSet):
    queryset = Meeting.objects.select_related("workspace").order_by("-created_at")
    serializer_class = MeetingSerializer

    def perform_create(self, serializer):
        serializer.save(workspace=self.require_active_workspace())

    @action(detail=True, methods=["post"])
    def end(self, _request, pk=None):
        meeting = self.get_object()
        meeting.status = Meeting.Status.ENDED
        meeting.ended_at = timezone.now()
        meeting.save(update_fields=["status", "ended_at", "updated_at"])
        return Response(self.get_serializer(meeting).data)
```

```py
# apps/api/core/views.py:187-199
@action(detail=True, methods=["get"])
def snapshot(self, _request, pk=None):
    meeting = self.get_object()
    segments = TranscriptSegment.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("start_ms", "created_at")[:500]
    artifacts = GeneratedArtifact.objects.filter(workspace=meeting.workspace, meeting=meeting).order_by("-created_at")[:50]
    events = OutboxEvent.objects.filter(workspace=meeting.workspace, aggregate_type="meeting", aggregate_id=str(meeting.id)).order_by("created_at")[:500]
    return Response({"meeting": ..., "segments": ..., "artifacts": ..., "events": ...})
```

```py
# apps/api/core/services.py:24-33
segment = TranscriptSegment.objects.create(**data)
emit_event(
  workspace=segment.workspace,
  aggregate_type="meeting",
  aggregate_id=str(segment.meeting_id),
  event_type="transcript.segment.created",
  payload={"segment_id": str(segment.id), "text": segment.text, "speaker": segment.speaker},
)
```

```py
# apps/api/core/consumers.py:19-43
class MeetingConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.meeting_id = self.scope["url_route"]["kwargs"]["meeting_id"]
        if not await user_can_access_meeting(...): close(4403)
        self.group_name = f"meeting_{self.meeting_id}"
        await self.accept()
        await self.send_json({"type": "connected", "meeting_id": str(self.meeting_id)})

    async def meeting_event(self, event):
        await self.send_json(event["payload"])
```

## Architecture

Current web app is single `App` in `apps/web/src/main.tsx`. Auth/session/workspace state loads from `apps/web/src/api.ts`. No routing, no meeting API calls, no websocket client, no reducer.

Backend already has workspace-scoped meeting resources. Active workspace resolved from session or `X-Workspace-Id` in `apps/api/core/views.py:41-54`; frontend currently relies on session switch.

Meeting dashboard data flow should be:
1. `getSession()` loads active workspace.
2. `listMeetings()` loads workspace meetings.
3. `createMeeting(title)` POST creates active-workspace meeting; include `Idempotency-Key`.
4. Selecting meeting calls `getMeetingSnapshot(id)`.
5. UI initializes reducer from snapshot: meeting, segments, artifacts, events; de-dupe by IDs.
6. Open `WebSocket` to `/ws/meetings/{id}/`; on reconnect, refetch snapshot before applying new events.
7. `submitTranscriptSegment()` POST creates segment. REST response should update UI optimistically or by snapshot/event. Current websocket live update may not fire unless outbox publisher exists.
8. Artifact panel can POST `/api/artifacts/` for `mermaid|chart|pptx`, then poll snapshot/artifacts/jobs or consume events.
9. Job panel reads `/api/jobs/?workspace={activeWorkspaceId}` then filters `job.input.meeting_id === selectedMeeting.id`.

Important constraints/risks:
- No observed outbox publisher to Channels. `emit_event()` writes DB only; `MeetingConsumer.meeting_event()` waits for group messages, but no `group_send` found. For Phase 12 frontend, implement snapshot/poll fallback and honest "Live via snapshot/poll; websocket connected" status unless backend publisher added.
- `snapshot()` only includes outbox events where `aggregate_type="meeting"`. Artifact queued/ready events use `aggregate_type="artifact"` (`apps/api/core/services.py:86-94`, `apps/api/core/tasks.py:37-45`), so activity feed may miss artifact events unless frontend also derives activity from artifact/job state or backend snapshot expands event query.
- `snapshot()` omits jobs. Use `/api/jobs/?workspace=...` and filter by `input.meeting_id`, or backend needs meeting-scoped jobs in snapshot.
- `TranscriptSegmentViewSet.perform_create()` calls `create_transcript_segment(...)` but does not return created instance from serializer save path explicitly; verify DRF response includes created segment. If not, rely on snapshot after POST.
- Backend list endpoints filter only by `workspace` query param; no generic `meeting` filter in `WorkspaceScopedViewSet`. Snapshot is best source for selected meeting transcript/artifacts.
- Current frontend single file will become large. Split recommended.

Likely files to change:
1. `apps/web/src/api.ts` - add meeting/transcript/artifact/job/event types and functions; add optional idempotency header helper.
2. `apps/web/src/main.tsx` - replace/extend Phase 11 landing with meeting dashboard shell, meeting selection, create/end, transcript form, panels.
3. `apps/web/src/styles.css` - add dashboard layout: sidebar meeting list, transcript stream, activity feed, jobs/artifacts panels, status badges.
4. New `apps/web/src/meetingReducer.ts` - reducer for snapshot + websocket events; de-dupe `segments`, `events`, `artifacts` by id.
5. New `apps/web/src/meetingSocket.ts` or hook file - websocket URL builder, reconnect, snapshot resync trigger.
6. New component files under `apps/web/src/components/` if split desired: `MeetingList`, `TranscriptPanel`, `ActivityFeed`, `JobPanel`, `ArtifactPanel`.
7. Possible backend change if live stream required this phase: `apps/api/core/tasks.py` or new outbox publisher task to `channel_layer.group_send`; maybe `apps/api/core/views.py:snapshot` include artifact/job events.

## Start Here

Open `apps/web/src/api.ts` first. Add typed client functions for existing backend endpoints, then build reducer/UI against those shapes. Next open `apps/web/src/main.tsx` because current app is one component and needs dashboard integration.

## Validation Commands

Frontend:
```bash
cd apps/web
npm install
npm run build
```

Local stack smoke:
```bash
docker compose -f infra/docker/compose.local.yml up --build
```

Backend checks:
```bash
cd apps/api
python -m pytest
python -m ruff check .
```

Manual smoke path:
1. Sign in.
2. Create/switch workspace if needed.
3. Create meeting.
4. Open meeting, verify snapshot loads.
5. Submit transcript text; verify transcript stream/activity feed updates after POST or snapshot refresh.
6. Refresh browser; verify same meeting snapshot no duplicates.
7. End meeting; verify status `ended` and transcript input disabled.
8. Request artifact; verify artifact card/job row moves queued/running/ready/failed via poll/snapshot.
