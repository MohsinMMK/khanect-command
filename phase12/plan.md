# Implementation Plan

## Goal
Deliver Phase 12 Meeting Dashboard UX so authenticated user can create/open/end meetings, submit manual transcripts, recover from WebSocket reconnect via snapshot without duplicates, and see timeline/activity/jobs/artifacts without real provider work.

## Tasks
1. **Define frontend meeting API contract**: Add typed client functions for existing Phase 12 REST endpoints.
   - File: `apps/web/src/api.ts`
   - Changes: Add exported types `Meeting`, `TranscriptSegment`, `GeneratedArtifact`, `JobRun`, `OutboxEvent`, `MeetingSnapshot`; add `listMeetings`, `createMeeting`, `endMeeting`, `getMeetingSnapshot`, `createTranscriptSegment`, `requestArtifact`, `listJobs`, `listArtifacts`; add idempotency-key helper for mutating calls.
   - Acceptance: `npm run build` passes; API functions use `credentials: "include"`, CSRF header from existing `apiFetch`, and `Idempotency-Key` on meeting create/transcript/artifact/end calls.

2. **Add backend snapshot/job filters needed by dashboard**: Make selected meeting page load all MEETUI-04 data from deterministic endpoints.
   - File: `apps/api/core/views.py`
   - Changes: Extend `MeetingViewSet.snapshot()` to include `jobs` filtered by `JobRun.input.meeting_id == meeting.id`; broaden `events` to include meeting aggregate events plus artifact aggregate events for artifacts in snapshot, or emit mirror meeting events in service layer. Add optional `?meeting=<id>` filtering to `GeneratedArtifactViewSet` and `JobRunViewSet` for cleaner UI polling.
   - Acceptance: `GET /api/meetings/{id}/snapshot/` returns `meeting`, `segments`, `artifacts`, `jobs`, `events`; artifacts/jobs belong only to requested meeting/workspace; cross-user snapshot remains 404.

3. **Make events dedupe-safe and activity-complete**: Ensure UI can render stable event rows for transcripts, meeting end, artifact queued/ready/failed.
   - File: `apps/api/core/services.py`
   - Changes: Add helper to build serialized outbox event payload shape with `id`, `event_type`, `aggregate_type`, `aggregate_id`, `payload`, `created_at`; enrich `transcript.segment.created` payload with full segment fields or enough IDs for reducer; emit meeting-scoped activity events for artifact queued and meeting end if snapshot broaden not enough.
   - File: `apps/api/core/views.py`
   - Changes: In `MeetingViewSet.end()`, emit `meeting.ended` once when status changes from active to ended.
   - File: `apps/api/core/tasks.py`
   - Changes: Emit `artifact.failed`/job failure activity event on failure/dead-letter; keep placeholder/local-template behavior only.
   - Acceptance: Creating transcript creates one `OutboxEvent` with stable `id`; ending meeting creates one `meeting.ended`; artifact success/failure visible in activity feed via snapshot.

4. **Bridge outbox to WebSocket for local live updates**: Add minimal publisher for Phase 12, not full production outbox system.
   - File: `apps/api/core/services.py`
   - Changes: After `OutboxEvent` insert, use `transaction.on_commit` to `channel_layer.group_send(f"meeting_{meeting_id}", {"type":"meeting.event", "payload": serialized_event})` for meeting-scoped events. For artifact events, route to owning meeting group using event payload `meeting_id`.
   - File: `apps/api/core/consumers.py`
   - Changes: Keep `connected` and `ping/pong`; ensure `meeting_event()` sends serialized event envelope, not payload-only fragments.
   - Acceptance: Authenticated connected browser receives transcript event after manual transcript POST in local single-process/dev stack. Note in comments/tests that this is Phase 12 local bridge, not durable multi-process outbox dispatcher.

5. **Add meeting state reducer**: Centralize snapshot/live merges and duplicate prevention.
   - New File: `apps/web/src/meetingReducer.ts`
   - Changes: Implement state shape `{ meeting, segments, artifacts, jobs, events, connectionStatus, lastSnapshotAt }`; actions `snapshotLoaded`, `eventReceived`, `segmentCreated`, `artifactRequested`, `jobsLoaded`, `meetingEnded`, `connectionChanged`; dedupe by `id` for segments/artifacts/jobs/events; sort transcript by `start_ms`, `created_at`; sort events by `created_at`.
   - Acceptance: Unit-style reducer code handles duplicate snapshot/live event without duplicate rows; `npm run build` passes.

6. **Add meeting WebSocket/reconnect helper**: Encapsulate WS connect, reconnect, and snapshot resync trigger.
   - New File: `apps/web/src/meetingSocket.ts`
   - Changes: Build ws URL from `window.location` using `/ws/meetings/{meetingId}/`; connect with session cookies; send ping optional; reconnect with bounded backoff; on `open`/reconnect call provided `onResync()` to fetch snapshot; on message call `onEvent()` only for event envelopes; expose cleanup.
   - Acceptance: Closing socket triggers reconnect and snapshot reload callback; duplicate `connected` messages do not mutate event list.

7. **Split meeting dashboard UI components**: Keep `main.tsx` orchestrating auth/workspace and selected meeting, move dashboard widgets into small components.
   - New Files: `apps/web/src/components/MeetingList.tsx`, `apps/web/src/components/MeetingDashboard.tsx`, `apps/web/src/components/TranscriptPanel.tsx`, `apps/web/src/components/ActivityFeed.tsx`, `apps/web/src/components/JobStatusPanel.tsx`, `apps/web/src/components/ArtifactPanel.tsx`
   - File: `apps/web/src/main.tsx`
   - Changes: After authenticated session and active workspace, load meetings; render sidebar list/create form; selected meeting dashboard; preserve existing sign-in/sign-out/workspace create/switch UX.
   - Acceptance: Authenticated user sees meeting list and can select/create meeting without losing Phase 11 auth/workspace features.

8. **Implement MEETUI-01 meeting actions**: Create/open/end from web app.
   - File: `apps/web/src/components/MeetingList.tsx`
   - Changes: Render meetings from `GET /api/meetings/`; create meeting form posts title with idempotency key; selecting meeting sets selected ID and loads snapshot.
   - File: `apps/web/src/components/MeetingDashboard.tsx`
   - Changes: Show meeting title/status/timestamps; end button calls `POST /api/meetings/{id}/end/`; disable end button once ended.
   - Acceptance: Browser flow login -> create meeting -> open snapshot -> end meeting -> status `ended` shown.

9. **Implement MEETUI-02 transcript submit/live timeline**: Manual transcript entry updates UI immediately and via snapshot/live events.
   - File: `apps/web/src/components/TranscriptPanel.tsx`
   - Changes: Speaker/text form; block empty text client-side; POST `/api/transcript-segments/`; dispatch returned segment or resync snapshot; render timeline from reducer segments; disable input when meeting ended or show honest ended state.
   - Acceptance: Submit transcript -> row appears without page reload; reload/open snapshot still shows same row; duplicate WS event does not duplicate row.

10. **Implement MEETUI-03 reconnect resync contract in UI**: Snapshot remains source of truth after reconnect.
    - File: `apps/web/src/components/MeetingDashboard.tsx`
    - Changes: On selected meeting change, fetch snapshot then start socket; on socket reconnect, refetch snapshot before/while applying live events; show connection state `connecting/connected/reconnecting/offline`; ignore duplicate event IDs.
    - File: `apps/web/src/meetingReducer.ts`
    - Changes: Dedupe all snapshot/live merges by stable IDs.
    - Acceptance: Manual test: close/reopen socket, create segment while disconnected, reconnect refetches snapshot; UI shows exactly one row per segment/event.

11. **Implement MEETUI-04 activity/jobs/artifacts panels**: Show timeline, activity, job status, artifact list with placeholder local artifacts only.
    - File: `apps/web/src/components/ActivityFeed.tsx`
    - Changes: Render `events` with `event_type`, timestamp, concise payload summary; include transcript, meeting ended, artifact queued/ready/failed.
    - File: `apps/web/src/components/JobStatusPanel.tsx`
    - Changes: Render jobs from snapshot or `listJobs({ meeting })`; badges for `queued/running/succeeded/failed/dead_letter`; show `last_error`.
    - File: `apps/web/src/components/ArtifactPanel.tsx`
    - Changes: Render artifacts from snapshot; provide buttons/forms for `mermaid`, `chart`, `pptx` artifact requests using existing local-template worker; poll/resync snapshot/jobs after request until terminal state or short timeout.
    - Acceptance: Request artifact -> artifact row appears queued/ready/failed; job panel shows matching status; no real provider integration introduced.

12. **Style dashboard layout**: Add readable meeting dashboard styles.
    - File: `apps/web/src/styles.css`
    - Changes: Add sidebar meeting list, dashboard grid, transcript stream, activity feed, job/artifact cards, badges, connection status, error/empty states; preserve existing auth/workspace styling.
    - Acceptance: UI usable at desktop width; important states visible: unauthenticated, no workspace, no meeting, loading, error, ended, reconnecting.

13. **Add backend Phase 12 tests**: Cover dashboard contracts and access boundaries.
    - File: `apps/api/core/tests/test_meeting_dashboard.py`
    - Changes: Tests for create/list/end/snapshot happy path; create idempotency replay/mismatch; transcript creates segment and outbox event; snapshot includes segments/artifacts/jobs/events; cross-user snapshot/end/transcript/artifact denied; ended meeting transcript behavior matches chosen contract.
    - Acceptance: `cd apps/api && python manage.py test core.tests.test_meeting_dashboard core.tests.test_auth_workspace` passes.

14. **Upgrade release-gate smoke for Phase 12**: Add API/browser-ish smoke for meeting dashboard flow.
    - File: `scripts/release-gate-smoke.py`
    - Changes: Extend smoke after auth/workspace: create meeting with idempotency; open snapshot; connect WS; submit transcript; verify segment in snapshot/live or snapshot fallback; simulate reconnect by closing WS, create second segment, reconnect, refetch snapshot, assert exactly 2 unique segments; request local-template artifact and verify job/artifact visible; end meeting and verify status.
    - File: `docs/implementation/release-gate.md`
    - Changes: Update evidence checklist to state Phase 12 reconnect means snapshot resync + duplicate prevention, not only two WS connects.
    - Acceptance: Smoke script exits 0 in local stack; release-gate doc no longer overstates current WS validation.

15. **Validate frontend build and full local stack**: Run final checks and record any limitations.
    - Files: no code file unless fixing failures from prior tasks.
    - Changes: Run required commands below; document known limitation that Phase 12 bridge is local/minimal and full durable outbox dispatcher/Redis channel layer remain reliability work if not implemented now.
    - Acceptance: Validation contract below passes or failures are documented with blocking reason.

## Files to Modify
- `apps/web/src/api.ts` - Meeting/transcript/artifact/job/event types and API functions with idempotency support.
- `apps/web/src/main.tsx` - Integrate meeting dashboard into existing auth/workspace app shell.
- `apps/web/src/styles.css` - Dashboard, panels, badges, connection/error/empty state styles.
- `apps/api/core/views.py` - Snapshot jobs/events expansion, meeting filters, meeting end event.
- `apps/api/core/services.py` - Dedupe-safe event envelopes, transcript/artifact event enrichment, minimal WS publish bridge.
- `apps/api/core/tasks.py` - Artifact failed/dead-letter activity event and event envelope consistency.
- `apps/api/core/consumers.py` - Send full event envelopes through WebSocket.
- `apps/api/core/tests/test_meeting_dashboard.py` - Backend Phase 12 contract tests.
- `scripts/release-gate-smoke.py` - Phase 12 create/open/transcript/reconnect/artifact/end smoke.
- `docs/implementation/release-gate.md` - Updated Phase 12 validation evidence language.

## New Files
- `apps/web/src/meetingReducer.ts` - Snapshot/live event reducer with ID-based dedupe and sorting.
- `apps/web/src/meetingSocket.ts` - WebSocket lifecycle, reconnect backoff, resync callback.
- `apps/web/src/components/MeetingList.tsx` - Meeting list, create form, open/select behavior.
- `apps/web/src/components/MeetingDashboard.tsx` - Selected meeting orchestration, snapshot load, socket lifecycle, end action.
- `apps/web/src/components/TranscriptPanel.tsx` - Manual transcript form and timeline stream.
- `apps/web/src/components/ActivityFeed.tsx` - Outbox event/activity renderer.
- `apps/web/src/components/JobStatusPanel.tsx` - Meeting job status list.
- `apps/web/src/components/ArtifactPanel.tsx` - Artifact list and local-template artifact request controls.

## Validation Contract
- **MEETUI-01**: Login, active workspace, create meeting via UI, list updates, open snapshot renders title/status/timestamps, end button changes status to `ended`, cross-user/cross-workspace access returns 404/honest UI error.
- **MEETUI-02**: Manual transcript form rejects empty text, POST persists segment, transcript row appears without reload, snapshot reload preserves row, duplicate WS event/snapshot does not duplicate row.
- **MEETUI-03**: UI fetches snapshot on open and after every WS reconnect; reducer dedupes by `segment.id`, `artifact.id`, `job.id`, `event.id`; smoke simulates disconnect and verifies exactly one rendered/logical row per created segment.
- **MEETUI-04**: Meeting page shows transcript timeline, activity feed, jobs, artifacts; artifact request uses existing local-template/Celery path only; failed/dead-letter jobs display honest error state.

### Commands
- `cd apps/api && python manage.py test core.tests.test_auth_workspace core.tests.test_meeting_dashboard`
- `cd apps/api && python -m pytest`
- `cd apps/api && python -m ruff check .`
- `cd apps/web && npm install`
- `cd apps/web && npm run build`
- `docker compose -f infra/docker/compose.local.yml up --build`
- `python scripts/release-gate-smoke.py`

### Manual Smoke
1. Sign in.
2. Create or select workspace.
3. Create meeting.
4. Open meeting; verify snapshot loads.
5. Submit transcript; verify timeline + activity update.
6. Force WS close/reload/reconnect; create another segment while disconnected if possible; verify snapshot resync and no duplicates.
7. Request `chart` or `mermaid` artifact; verify artifact and job panels update queued/running/ready or failed.
8. End meeting; verify status and disabled transcript input.

## Dependencies
- Task 1 before frontend tasks 5-11.
- Tasks 2-4 before reliable MEETUI-03/04 validation; frontend can start with snapshot/poll fallback but live WS acceptance depends on Task 4.
- Task 5 before tasks 6, 9, 10, 11.
- Task 6 before Task 10.
- Task 7 before tasks 8-11.
- Tasks 8-11 before styling polish Task 12 and smoke Task 14.
- Task 13 depends on backend tasks 2-4.
- Task 14 depends on tasks 8-11 and enough backend support from tasks 2-4.
- Task 15 depends on all implementation tasks.

## Risks
- WebSocket live path currently incomplete: no existing `group_send`; minimal Phase 12 bridge is not substitute for durable transactional outbox dispatcher.
- In-memory Channels layer works only single-process; API/worker split or multi-container real-time needs Redis channel layer later. Do not expand scope into full provider/reliability work unless required by tests.
- Snapshot currently omits jobs and artifact events; if not expanded, MEETUI-04 must use extra polling and derived activity, weaker UX.
- Live event payload currently lacks event `id`/`event_type`; reducer cannot safely dedupe without event envelope changes.
- Ended meetings currently still accept transcript API writes unless server check added. Decision needed: Phase 12 minimum can block in UI, stronger contract rejects server-side with 400/409.
- Existing smoke says WS reconnect but only checks repeated connect. Must update evidence to avoid false confidence.
- Frontend has no test framework. Phase 12 validation should rely on `npm run build`, backend tests, release-gate smoke, and manual/native browser smoke unless test framework added deliberately.
- Idempotency middleware may race on concurrent same-key writes; acceptable for double-click smoke, not full product guarantee.
- Snapshot caps 500 segments/events and 50 artifacts; okay MVP, but no pagination/truncation UX yet.
- Keep Phase 12 scope: no faster-whisper, Ollama, SearXNG, real AI command jobs, public proxy/DNS, or provider health expansion.
