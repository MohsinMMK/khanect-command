# Code Context

## Files Retrieved
1. `.planning/REQUIREMENTS.md` (lines 1-61) - v1.1 requirement map; MEETUI-01..04 pending.
2. `.planning/ROADMAP.md` (lines 1-129) - Phase 12 success criteria and planned work 12-01..12-05.
3. `docs/implementation/release-gate.md` (lines 1-35) - current release gate evidence and existing smoke claims.
4. `scripts/release-gate-smoke.py` (lines 1-197) - current API/Node smoke; auth/workspace, WS reconnect, idempotency, failed job, backup restore.
5. `apps/api/core/tests/test_auth_workspace.py` (lines 1-181) - current Django tests; auth/session/workspace boundaries and idempotency.
6. `apps/api/core/views.py` (lines 1-240) - REST entry points for sessions, workspaces, meetings, snapshots, transcript segments, artifacts, jobs.
7. `apps/api/core/consumers.py` (lines 1-40) - WebSocket auth and connect behavior.
8. `apps/api/core/services.py` (lines 1-112) - outbox event creation, transcript creation, artifact request events.
9. `apps/api/core/models.py` (lines 1-191) - domain models for Meeting, TranscriptSegment, OutboxEvent, GeneratedArtifact, JobRun.
10. `apps/api/core/middleware.py` (lines 1-66) - idempotency scope/replay middleware.
11. `apps/api/core/serializers.py` (lines 1-111) - API shape for meetings, transcript segments, artifacts, jobs, events.
12. `apps/api/config/asgi.py` (lines 1-20) - Channels routing with session auth and origin validation.
13. `apps/api/config/settings.py` (lines 1-114) - session/CSRF/auth defaults, in-memory channel layer.
14. `apps/web/src/api.ts` (lines 1-84) - current frontend API client; auth/workspace only.
15. `apps/web/src/main.tsx` (lines 1-178) - current frontend UI; Phase 11 auth/workspace only.
16. `apps/web/package.json` (lines 1-24) - no test script; build only.
17. `apps/api/pyproject.toml` (lines 1-32) - pytest config and dependencies.

## Key Code

### Phase 12 requirements
- `MEETUI-01`: create/open/end meetings from web app.
- `MEETUI-02`: submit transcript text manually and see live updates.
- `MEETUI-03`: WebSocket reconnect resyncs meeting snapshot without duplicate events.
- `MEETUI-04`: UI shows meeting timeline, activity feed, job status, artifact list.
- Success criteria in `.planning/ROADMAP.md` lines 32-45: create/open/end, manual transcript streams to UI, reconnect snapshot avoids duplicate rendering.

### Existing REST contract
- `GET/POST /api/meetings/` via `MeetingViewSet`; create ignores payload workspace and uses active workspace (`apps/api/core/views.py` lines 166-171).
- `POST /api/meetings/{id}/end/` sets `status=ended`, `ended_at=now` (`apps/api/core/views.py` lines 173-179).
- `GET /api/meetings/{id}/snapshot/` returns:
  - `meeting`
  - `segments` ordered by `start_ms`, `created_at`, max 500
  - `artifacts` ordered newest first, max 50
  - `events` for `aggregate_type="meeting"`, max 500
  (`apps/api/core/views.py` lines 181-199).
- `POST /api/transcript-segments/` validates related meeting belongs to active workspace, then `create_transcript_segment(...)` (`apps/api/core/views.py` lines 202-212).
- `POST /api/artifacts/` validates active workspace, creates queued artifact, starts artifact job (`apps/api/core/views.py` lines 227-238).
- `GET /api/jobs/` read-only, workspace-scoped (`apps/api/core/views.py` lines 240-243).

### Existing WebSocket contract
- Route: `ws/meetings/<uuid:meeting_id>/` (`apps/api/core/routing.py` lines 1-8).
- Auth: `AuthMiddlewareStack` + `AllowedHostsOriginValidator` (`apps/api/config/asgi.py` lines 13-20).
- Access check: meeting must exist where `workspace__owner=user` (`apps/api/core/consumers.py` lines 12-16).
- On connect: joins `meeting_{id}` group and sends `{"type":"connected","meeting_id":...}` (`apps/api/core/consumers.py` lines 19-28).
- Ping/pong supported (`apps/api/core/consumers.py` lines 34-37).
- Live event handler exists (`meeting_event`) but no publisher found (`apps/api/core/consumers.py` lines 38-39; grep found no `group_send`).

### Existing event/data flow
- Manual transcript insert creates `TranscriptSegment`, then outbox event:
  - `aggregate_type="meeting"`
  - `event_type="transcript.segment.created"`
  - payload only `segment_id`, `text`, `speaker`
  (`apps/api/core/services.py` lines 24-35).
- Artifact request creates `JobRun`, sets artifact queued, emits `artifact.queued` with `aggregate_type="artifact"` (`apps/api/core/services.py` lines 79-101).
- Artifact completion/failure emits `artifact.ready` with `aggregate_type="artifact"` only on success (`apps/api/core/tasks.py` lines 18-55).
- Snapshot currently only includes outbox events where `aggregate_type="meeting"`; artifact events excluded (`apps/api/core/views.py` line 191).
- `OutboxEvent` has durable `id`, `payload`, `published_at`, `attempts`, `last_error`; no sequence field beyond `created_at` (`apps/api/core/models.py` lines 132-144).

### Current test/smoke coverage
- Django tests cover:
  - login/logout/session
  - CSRF-enforced login path
  - anonymous private API denied
  - cross-user private data returns 404
  - active workspace writes override spoofed payload workspace
  - cross-workspace transcript/artifact writes rejected
  - idempotency replay/mismatch, scoped by user/workspace
  (`apps/api/core/tests/test_auth_workspace.py` lines 12-181).
- Release smoke covers:
  - auth/workspace API behavior
  - WS connect twice returns `connected`, anonymous rejected
  - idempotency duplicate/mismatch
  - failed artifact job `failed/dead_letter`
  - pg_dump/restore
  (`scripts/release-gate-smoke.py` lines 13-197).
- No frontend test framework found. `apps/web/package.json` has `dev`, `build`, `preview` only; no `test`, Playwright, or Vitest.

## Architecture

Browser session uses cookie auth + CSRF. `api.ts` sends credentials and CSRF for mutating calls. Backend stores active workspace in Django session. All workspace-scoped DRF viewsets filter by `workspace__owner=request.user`; create paths use server-side active workspace, not client workspace payload.

Meeting dashboard should sit on top of existing REST + WebSocket split:
1. REST snapshot is source of truth after open/reconnect.
2. WebSocket should provide low-latency event hints.
3. UI reducer should merge snapshot + live events by stable ids (`segment.id`, `artifact.id`, `job.id`, `event.id`) and never render duplicates.
4. Transcript submit should POST durable segment first; WebSocket event must not be source of durability.
5. Job/artifact panels should read from snapshot plus `/api/jobs/` and `/api/artifacts/` polling or events until real outbox publisher exists.

Current server has REST shape for MEETUI-01/02/04, but frontend lacks calls/types/UI. Current WebSocket accepts auth and sends `connected`, but no snapshot push, no outbox publisher, no live transcript event delivery.

## Validation Contract

### MEETUI-01: create/open/end meetings from web app
Required pass conditions:
- Authenticated user with active workspace sees meeting list from `GET /api/meetings/`.
- Creating meeting via UI sends `POST /api/meetings/` with title and idempotency key; response status 201; returned `workspace` equals active workspace.
- Opening meeting loads `GET /api/meetings/{id}/snapshot/` and renders title/status/timestamps.
- Ending meeting calls `POST /api/meetings/{id}/end/`; UI updates status to `ended`, disables transcript input or clearly marks meeting ended.
- Cross-workspace meeting URL returns 404 and UI shows honest not-found/forbidden state.

Minimum API tests:
- Authenticated create/list/end/snapshot happy path.
- Payload workspace spoof ignored on meeting create.
- Cross-user meeting list/detail/snapshot/end denied as 404.
- Duplicate create with same idempotency key returns same meeting; mismatched body returns 409.

Minimum browser smoke:
- Login -> create workspace or select workspace -> create meeting -> open -> end -> status shown `ended`.

### MEETUI-02: manual transcript submit + live updates
Required pass conditions:
- UI posts `POST /api/transcript-segments/` with `meeting`, `speaker`, `text`, optional timing/source.
- API persists segment under active workspace and meeting workspace; cross-workspace related write rejected.
- UI renders submitted segment without waiting for page reload.
- If WebSocket event arrives, reducer does not duplicate already-rendered optimistic/API result.
- Empty text blocked client-side and server-side validation error displayed.

Minimum API tests:
- Create transcript segment under active workspace emits one `OutboxEvent` with `event_type="transcript.segment.created"`.
- Cross-workspace meeting in payload returns 403.
- Snapshot includes created segment.

Minimum browser smoke:
- Open meeting -> submit transcript -> segment appears in transcript/timeline -> reload snapshot still shows segment.

### MEETUI-03: WebSocket reconnect resyncs snapshot without duplicates
Required pass conditions:
- On meeting page open, UI first fetches snapshot, then connects WebSocket, or connects then fetches snapshot with deterministic reducer.
- On WS close/error, UI reconnects with backoff.
- After reconnect, UI refetches `/api/meetings/{id}/snapshot/`.
- Reducer dedupes by stable IDs:
  - segments: `segment.id`
  - artifacts: `artifact.id`
  - jobs: `job.id`
  - events: `event.id`
- Duplicate WebSocket messages and duplicate snapshot events do not render duplicate rows.
- Anonymous/cross-workspace WS rejected.

Minimum API/Node smoke upgrades:
- Connect authenticated WS, fetch snapshot, create transcript segment through API, verify either live event received or snapshot resync includes segment.
- Simulate reconnect by closing socket, creating another segment while disconnected, reconnecting, refetching snapshot, verifying exactly 2 unique segments.
- Verify anonymous WS rejected and Bob cannot connect Alice meeting.

Current `scripts/release-gate-smoke.py` WS check is insufficient: it only connects twice and checks `type == "connected"`; it does not verify snapshot resync, event delivery, or duplicate suppression.

### MEETUI-04: timeline, activity feed, job status, artifact list
Required pass conditions:
- Meeting page renders:
  - timeline/transcript from snapshot `segments`
  - activity feed from snapshot `events`
  - artifact list from snapshot `artifacts`
  - job status from `/api/jobs/` filtered client-side/server-side to meeting-related jobs, or included in enhanced snapshot
- Artifact request from UI creates queued artifact and visible job/status progression.
- Failed/dead-letter job renders honest error state.
- Artifact `ready/failed` status can be refreshed without full page reload (poll or WS).

Minimum API tests:
- Artifact create returns queued artifact and creates `JobRun` scoped to same workspace.
- Snapshot includes artifact list for meeting.
- `/api/jobs/` inaccessible cross-user and only current user workspaces visible.
- Failed artifact job state visible through `/api/jobs/` and artifact detail/list.

Minimum browser smoke:
- Open meeting -> request chart/mermaid artifact -> artifact row appears queued/running/ready or failed -> jobs panel shows matching job state.

## Risks

1. WebSocket live path incomplete. `MeetingConsumer` can receive group events, but no `channel_layer.group_send` publisher found. Manual transcript will not stream live through WS today.
2. Release gate overstates WS reconnect. Docs say reconnect verified, script only verifies two fresh `connected` messages. No snapshot resync or duplicate test.
3. Snapshot/event mismatch for artifacts. Artifact events use `aggregate_type="artifact"`; meeting snapshot only includes `aggregate_type="meeting"`. Activity feed may miss artifact queued/ready events unless query expands by meeting/artifact relationship or event payload includes meeting aggregate.
4. Live event payload lacks event id/type. `meeting_event` would send only payload if published. Reducer needs stable `event.id` and `event_type` to dedupe/render activity.
5. In-memory Channels layer. `CHANNEL_LAYERS` uses `InMemoryChannelLayer`; will fail cross-process/container real-time publishing. Fine for single-process tests, risky for VPS worker/API split.
6. Jobs not meeting-filtered in API. `GET /api/jobs/` is workspace-scoped only. UI must filter by `input.meeting_id` or backend should add meeting filter/snapshot jobs.
7. Frontend missing Phase 12 API/types/UI. `api.ts` only supports health/auth/workspaces; `main.tsx` only auth/workspace. No meeting dashboard code yet.
8. Browser smoke absent. No Playwright/Vitest/test script. Phase 12 needs real browser smoke or native browser automation script around login/create/open/transcript/reconnect/end.
9. Auth boundary currently owner-only, not team membership. OK for current one-owner workspace model, but future teams will need different access checks.
10. Ended meeting still accepts transcript API unless UI blocks; server has no status check in `TranscriptSegmentViewSet.perform_create`. Decide whether ended meetings reject transcript writes.
11. Idempotency replay stores JSON response only after response returns. Concurrent same-key requests may race/execute twice because lock semantics are skeletal. Low risk for smoke, product risk for double-click create.
12. Snapshot caps hard-coded: 500 segments/events, 50 artifacts. OK MVP, but UI needs visible truncation or pagination later.

## Start Here
Open `apps/api/core/views.py` first. It defines meeting, transcript, snapshot, artifact, and job API contracts Phase 12 UI must consume; then open `apps/api/core/consumers.py` for reconnect gap.
