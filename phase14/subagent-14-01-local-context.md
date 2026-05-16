# Phase 14 14-01 Local Context — Decision/Action Data Structures

## Scope
- Request: inspect PRD, planning docs, API models/serializers/views/tests. No code edits.
- Phase target: 14-01 adds durable decision/action data structures; later 14-02 summary, 14-03 command jobs.

## Product/planning requirements
- `docs/product/PRD.md:103-108`: MVP must detect commands, decisions, action items, research requests; preserve summaries, decisions, actions, memory.
- `docs/product/PRD.md:236-254`: each transcript segment flow: store, broadcast, classify intent (`Decision`, `Action item`, `Open question`), retrieve context, update summary, dispatch task, store outputs, broadcast activity.
- `docs/product/PRD.md:326-344`: meeting intelligence maintains running summary, decisions, action items, open questions, key topics, research findings, relevant context; durable memory later includes project decisions.
- `docs/product/PRD.md:420-437`: intended core models include `ActionItem`, `MeetingDecision`, `MeetingSummary`, alongside `TranscriptSegment`, `GeneratedArtifact`, `OutboxEvent`, `JobRun`, etc.
- `docs/product/PRD.md:470-489`: WebSocket server events include `meeting.summary.updated`, `decision.created`, `action_item.created`.
- `docs/product/PRD.md:520-526`: frontend Meeting Intelligence Panel must show running summary, decisions, action items, open questions.
- `.planning/REQUIREMENTS.md:31-34`: `INTEL-01` decisions durable records or artifact JSON; `INTEL-02` action items with owner/status/due-date placeholders; `INTEL-03` summary; `INTEL-04` command jobs.
- `.planning/ROADMAP.md:64-75`: Phase 14 goal: transcript becomes summaries, decisions, actions, command jobs. 14-01 specifically: add decision/action data structures.

## Existing backend shape
- Models in `apps/api/core/models.py`:
  - `TimestampedModel` base at line 12 gives `created_at`, `updated_at`.
  - `Workspace` line 20, `Meeting` line 30 (`workspace`, `title`, `status`, `started_at`, `ended_at`). No `running_summary` field yet.
  - `TranscriptSegment` line 47: `workspace`, `meeting`, `speaker`, `text`, `source`, `start_ms`, `end_ms`, `confidence`, `revision`; ordered by `start_ms`, `created_at`; index on `workspace, meeting, created_at`.
  - `GeneratedArtifact` line 97: workspace/meeting/kind/title/status/content/file/error. Pattern for meeting-owned generated output.
  - `OutboxEvent` line 132: durable event row with `workspace`, aggregate, event type, JSON payload, publish metadata.
  - `JobRun` line 147: workspace-scoped job status/provider/input/output/error timestamps.
- Current migrations: `apps/api/core/migrations/0001_initial.py`, `0002_idempotency_scope.py`; new data structures require migration `0003_*`.
- No existing `ActionItem`, `MeetingDecision`, `MeetingSummary`, `ResearchTask`, `OpenQuestion` models.

## Existing serializers/API/snapshot patterns
- Serializers in `apps/api/core/serializers.py`:
  - `MeetingSerializer` line 54.
  - `TranscriptSegmentSerializer` line 61 includes workspace/meeting but marks `workspace` read-only.
  - `GeneratedArtifactSerializer` line 108; write accepts meeting/kind/title, generated fields read-only.
  - `JobRunSerializer` line 115 read-only; `OutboxEventSerializer` line 129 read-only.
- View patterns in `apps/api/core/views.py`:
  - `WorkspaceScopedViewSet` filters querysets by `workspace__owner` and optional `?workspace=`; active workspace required for writes.
  - `MeetingViewSet` line 183 creates meetings in active workspace; `end` emits `meeting.ended`.
  - `MeetingViewSet.snapshot` line 207 returns `meeting`, `segments`, `artifacts`, `jobs`, `events`. It filters events by meeting aggregate, artifact aggregate IDs, or `payload__meeting_id`.
  - `TranscriptSegmentViewSet` line 253 validates active workspace, rejects ended meetings, then calls service.
  - `GeneratedArtifactViewSet` line 310 filters optional `?meeting=`, validates active workspace, queues artifact job.
  - `JobRunViewSet` line 330 is read-only, filters optional `?meeting=` via JSON `input__meeting_id`.
- Routes in `apps/api/core/urls.py`: DRF router registers `meetings`, `transcript-segments`, `context-uploads`, `audio-chunks`, `artifacts`, `jobs`, `provider-health`. 14-01 likely adds `decisions` and `action-items` route names.

## Existing event/job patterns
- `apps/api/core/services.py:68`: `emit_event(...)` creates `OutboxEvent`, publishes after commit.
- `services.py:40`: `publish_event_after_commit` sends Channels group `meeting_{meeting_id}` if `aggregate_type == meeting` or payload has `meeting_id`; increments attempts or records last_error.
- `services.py:81`: `create_transcript_segment` wraps create + `transcript.segment.created` event payload containing full segment.
- `services.py:217`: `request_llm_generation` creates `JobRun` `llm.{purpose}`, emits `llm.queued`, schedules Celery queue `llm`.
- `services.py:237`: `request_research_search` creates `JobRun` `research.search`, emits `research.queued`, queue `research`.
- `apps/api/core/tasks.py:91-129`: Ollama task emits `llm.completed`/`llm.failed` with `meeting_id` in payload.
- `tasks.py:181-217`: artifact task emits `artifact.ready`/`artifact.failed` with `meeting_id`.
- For new manual/data-structure create/update operations: follow data-first pattern: save row inside transaction, emit outbox event after row exists. Event payload must include `meeting_id` so snapshot/WebSocket bridge catches it.

## Existing tests to extend
- `apps/api/core/tests/test_meeting_dashboard.py`:
  - Lines 26-47: create/list/end/snapshot and idempotency.
  - Lines 49-64: transcript create emits outbox and appears in snapshot.
  - Lines 71-93: artifact job/events visible in snapshot; jobs endpoint by meeting.
  - Lines 95-105: cross-user snapshot/end/artifact denied.
- `apps/api/core/tests/test_auth_workspace.py:120-158`: writes use active workspace, payload workspace ignored, cross-workspace related writes rejected.
- `test_auth_workspace.py:163-179`: idempotency replays same body/rejects mismatch; same key scoped per user/workspace/path.
- `apps/api/core/tests/test_provider_jobs.py:30-67`: meeting detail actions queue jobs and reject cross-workspace meetings.
- `apps/api/core/tests/test_audio_transcription.py:108-134`: transcription task creates transcript; failure updates job/provider and emits event.

## Recommended 14-01 model fields
### `MeetingDecision(TimestampedModel)`
- `id`: UUID primary key.
- `workspace`: FK `Workspace`, `on_delete=CASCADE`.
- `meeting`: FK `Meeting`, `related_name="decisions"`, `on_delete=CASCADE`.
- `transcript_segment`: nullable FK `TranscriptSegment`, `related_name="decisions"`, `on_delete=SET_NULL`; source trace.
- `title`: `CharField(max_length=220)`; concise decision label.
- `description`: `TextField(blank=True)`; full text/rationale.
- `status`: choices: `proposed`, `accepted`, `superseded`, `reversed`; default likely `accepted` for extracted/manual decisions.
- `decided_by`: `CharField(max_length=160, blank=True)`; placeholder until speaker/user attribution.
- `decided_at`: `DateTimeField(null=True, blank=True)`; default may be now on create, but nullable for extraction.
- `confidence`: `FloatField(null=True, blank=True)` for AI extraction.
- `metadata`: `JSONField(default=dict, blank=True)` for model/source/rationale/source spans.
- Indexes: `(workspace, meeting, created_at)`; maybe `(workspace, meeting, status)`.

### `ActionItem(TimestampedModel)`
- `id`: UUID primary key.
- `workspace`: FK `Workspace`, `on_delete=CASCADE`.
- `meeting`: FK `Meeting`, `related_name="action_items"`, `on_delete=CASCADE`.
- `transcript_segment`: nullable FK `TranscriptSegment`, `related_name="action_items"`, `on_delete=SET_NULL`.
- `title`: `CharField(max_length=220)`.
- `description`: `TextField(blank=True)`.
- `owner_label`: `CharField(max_length=160, blank=True)`; placeholder owner name/text.
- `assignee`: optional nullable FK to auth user? Safer defer unless needed; PRD only says owner placeholder.
- `due_at`: `DateTimeField(null=True, blank=True)` or `due_date = DateField(null=True, blank=True)`. Requirement says due-date placeholders; date-only likely enough, but `due_at` more flexible.
- `status`: choices: `open`, `in_progress`, `done`, `blocked`, `cancelled`; default `open`.
- `priority`: choices optional (`low`, `normal`, `high`) default `normal` if useful; can skip for minimal 14-01.
- `confidence`: `FloatField(null=True, blank=True)`.
- `metadata`: `JSONField(default=dict, blank=True)`.
- Indexes: `(workspace, meeting, status)`, `(workspace, meeting, created_at)`.

## API/serializer/snapshot changes
- Add `MeetingDecisionSerializer` and `ActionItemSerializer` with fields above; read-only: `id`, `workspace`, `created_at`, `updated_at`; `confidence` likely read/write optional only if internal/manual tests need it.
- Add `MeetingDecisionViewSet` and `ActionItemViewSet` extending `WorkspaceScopedViewSet`:
  - Querysets select_related workspace/meeting/transcript_segment; order newest first.
  - Filter optional `?meeting=` like artifacts/jobs.
  - `perform_create`: use active workspace; validate `meeting.workspace_id == workspace.id` and owner; reject ended meeting? Product allows post-meeting review maybe action capture after end. Existing transcript/audio reject ended; artifact does not. For durable intelligence, allow create after ended unless explicit command says live-only.
  - If `transcript_segment` supplied, validate it belongs to same workspace/meeting.
  - Save `workspace=active_workspace` ignoring payload workspace.
  - Emit `decision.created` or `action_item.created` event with `meeting_id`, object payload.
- Register routes in `urls.py`: likely `router.register("decisions", MeetingDecisionViewSet, basename="decision")`; `router.register("action-items", ActionItemViewSet, basename="actionitem")`.
- Update `MeetingViewSet.snapshot`:
  - Query decisions/actions for meeting, likely latest 100 or all bounded.
  - Return keys: `decisions`, `action_items`.
  - Include their event aggregates in event filter. Simpler: events already caught via `payload__meeting_id`; ensure events include `meeting_id`. Could also collect IDs and include aggregate_type in `decision/action_item` for future robustness.

## Event shape
- Use aggregate types: `decision`, `action_item`.
- Event types: exact PRD names `decision.created`, `action_item.created`.
- Payloads should be full enough for frontend reducer without extra fetch:
  - Decision payload: `{meeting_id, decision: {id, workspace, meeting, transcript_segment, title, description, status, decided_by, decided_at, confidence, metadata, created_at, updated_at}}`.
  - Action payload: `{meeting_id, action_item: {id, workspace, meeting, transcript_segment, title, description, owner_label, due_at/due_date, status, confidence, metadata, created_at, updated_at}}`.
- Consider later events for updates: `decision.updated`, `action_item.updated`, but 14-01 can start with created if tests only create/snapshot.

## Tests recommended for 14-01
- Model/serializer/API create:
  - POST `/api/decisions/` with active workspace meeting creates row under active workspace; response includes fields; outbox has `decision.created`.
  - POST `/api/action-items/` creates row with `owner_label`, `status=open`, `due_at`/`due_date`; outbox has `action_item.created`.
- Snapshot:
  - `GET /api/meetings/{id}/snapshot/` includes `decisions` and `action_items` arrays.
  - Event list includes `decision.created`/`action_item.created`.
- Workspace safety:
  - Payload `workspace` ignored; active workspace used.
  - Cross-workspace meeting rejected with 403 (or 404 if detail action; viewset create likely 403 matching transcript/artifact tests).
  - Cross-workspace transcript_segment rejected.
  - Unauthenticated access denied via existing `WorkspaceScopedViewSet`.
- Idempotency:
  - Repeated POST with same `Idempotency-Key` replays same object; mismatch returns 409. Existing middleware should handle if response JSON.
- Optional update tests if PATCH enabled:
  - Status transition PATCH emits update event and remains workspace-scoped. If not needed, restrict to create/list/retrieve? Existing ModelViewSet allows update by default; either test or limit methods consciously.

## Migration risks / decisions needed
- Name collision: PRD says `ActionItem` and `MeetingDecision`; use those exact class names for traceability.
- `due_date` vs `due_at`: requirement says due-date placeholders. Choose date-only for user-facing action due dates, or datetime for timezone consistency. Pick once; frontend/API contract follows.
- `assignee` FK: avoid now unless user model ownership required. `owner_label` satisfies placeholder without team membership model.
- Ended meetings: existing transcript/audio reject ended; artifacts and provider jobs can run after. Decisions/actions are post-meeting review data, so allowing ended meeting creates is likely correct. If planner wants stricter live-only, document tradeoff.
- ViewSet update behavior: default `ModelViewSet` permits update/delete. If 14-01 only adds structures, consider `http_method_names = ["get", "post", "patch", "head", "options"]` and disallow delete, or keep consistent with current mutable artifacts/workspaces. Need explicit product choice.
- Event serialization duplication: avoid hand-building divergent payloads in views. Could add serializer helper or service functions `create_meeting_decision`, `create_action_item`, similar to `create_transcript_segment`.
- Snapshot bounds: existing snapshot caps segments 500, artifacts 50, jobs 100, events 500. Add sane caps decisions/actions 100 each.
- Migrations on existing DB safe: new tables only, no backfill. If adding non-null fields use defaults. No data loss risk.

## Validation commands
- After implementation, run targeted API tests:
  - `cd apps/api && python manage.py makemigrations --check --dry-run` after committed migration should report no changes.
  - `cd apps/api && python manage.py test core.tests.test_meeting_dashboard core.tests.test_auth_workspace`
  - Add and run new `core.tests.test_meeting_intelligence_structures`.
- If full check affordable: `cd apps/api && python manage.py test core.tests`.

## Compact implementation plan
1. Add `MeetingDecision` and `ActionItem` models + migration with workspace/meeting/source/status/confidence/metadata fields and indexes.
2. Add serializers.
3. Add service helpers that validate/save? At minimum create helper emits events with PRD event names and `meeting_id` payload.
4. Add viewsets/routes with active workspace enforcement and optional meeting filter.
5. Extend meeting snapshot with `decisions`, `action_items`; ensure events included.
6. Add tests for create/event/snapshot/workspace/idempotency/cross-workspace source validation.
