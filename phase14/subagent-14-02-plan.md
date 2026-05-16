# Implementation Plan

## Goal
Add honest async meeting summary workflow: transcript + retrieved context -> Ollama summary checkpoint -> REST snapshot/WebSocket update.

## Tasks
1. **Add summary model**: Store durable checkpoints.
   - File: `apps/api/core/models.py`
   - Changes: add `MeetingSummary(TimestampedModel)` with UUID `id`, `workspace`, `meeting`, nullable `job`, `status` (`queued/running/ready/failed`), `source` (`auto/manual`), `revision`, `summary_text`, `key_points` JSON list, `open_questions` JSON list, `context_refs` JSON list, `transcript_segment_count`, nullable `from_segment`/`to_segment`, `model_name`, `error_message`, `metadata`.
   - Acceptance: model indexes on `(workspace, meeting, -revision)` and `(workspace, meeting, status)`; no existing table changed.

2. **Create migration**: Add summary table only.
   - File: `apps/api/core/migrations/0004_meetingsummary.py`
   - Changes: migration depends on `0003_actionitem_meetingdecision`; creates `MeetingSummary`.
   - Acceptance: `cd apps/api && python manage.py makemigrations --check --dry-run` clean after migration exists.

3. **Add serializer**: Expose read-only summary contract.
   - File: `apps/api/core/serializers.py`
   - Changes: import `MeetingSummary`; add `MeetingSummarySerializer`; fields mirror model; read-only all except none for now.
   - Acceptance: snapshot can serialize latest summary with status and error; client cannot spoof summary content.

4. **Add summary prompt/workflow helpers**: Build bounded CPU-safe prompt.
   - New File: `apps/api/core/summaries.py`
   - Changes: add helpers:
     - `build_summary_query(meeting)` from latest transcript text + decisions/action titles.
     - `build_summary_prompt(meeting, previous_summary, segments, context_results, decisions, action_items)` with strict JSON response instruction.
     - `parse_summary_response(text)` returning `{summary_text, key_points, open_questions}`; fallback stores raw text as `summary_text` if JSON invalid.
     - hard caps: latest 30 segments, 5 context chunks, prompt char cap ~12k.
   - Acceptance: unit tests can build prompt without provider; no paid/GPU assumptions.

5. **Add queue service**: Create data first, job second.
   - File: `apps/api/core/services.py`
   - Changes: import `MeetingSummary`; add `serialize_summary_payload(summary)` and `request_summary_update(workspace, meeting, trigger, transcript_segment=None, source='auto')`.
     - Skip if queued/running `llm.summary_update` exists for meeting.
     - Compute next `revision` from latest summary.
     - Create `JobRun(provider='ollama', job_type='llm.summary_update', input={meeting_id, summary_id, trigger, transcript_segment_id})`.
     - Create `MeetingSummary(status='queued', job=job, revision=next_revision, source=source)`.
     - Emit `meeting.summary.queued` with `meeting_id`, `summary_id`, `job_id`, `status`.
     - Use `transaction.on_commit()` to call Celery `update_meeting_summary.apply_async(args=[summary_id, job_id], queue='llm')`.
   - Acceptance: no task starts before DB commit; queued summary visible in snapshot.

6. **Trigger summary from transcript**: Auto queue, but bounded.
   - File: `apps/api/core/services.py`
   - Changes: in `create_transcript_segment`, after segment row/event, call `maybe_request_summary_update(segment)`.
     - Add setting gate: summarize every `SUMMARY_TRIGGER_SEGMENT_COUNT` transcript segments, default `3`; tests can override to `1`.
     - Do not enqueue if meeting ended? Allow if transcript creation allowed; ended meetings cannot receive transcript today.
   - Acceptance: segment create emits transcript event and queues at most one summary job for meeting.

7. **Add summary Celery task**: Use existing provider path + health/circuit.
   - File: `apps/api/core/tasks.py`
   - Changes: add `update_meeting_summary(summary_id, job_id)`.
     - Load summary/job/meeting/workspace.
     - `start_job(job)` and set summary `running`.
     - `assert_provider_available('ollama')`.
     - Retrieve recent transcript, latest previous ready summary, decisions, action items.
     - Call existing `retrieve_context(workspace, query, limit=5)`.
     - Call `OllamaProvider().generate(prompt)`.
     - On success: `record_provider_success('ollama')`, save summary `ready` fields (`summary_text`, `key_points`, `open_questions`, `context_refs`, `model_name`, segment counts), `succeed_job`, emit `meeting.summary.updated` with serialized summary.
     - On failure/circuit: `record_provider_failure('ollama', error)`, save summary `failed/error_message`, `fail_job`, emit `meeting.summary.failed` with `meeting_id`, `summary_id`, `job_id`, `status`, `error`; re-raise.
   - Acceptance: all LLM work async on `llm` queue; provider health/circuit used.

8. **Route task to llm queue**: Make queue explicit.
   - File: `apps/api/config/settings.py`
   - Changes: add `"core.update_meeting_summary": {"queue": "llm"}` to `CELERY_TASK_ROUTES`; add `SUMMARY_TRIGGER_SEGMENT_COUNT`, `SUMMARY_PROMPT_MAX_CHARS`, `SUMMARY_CONTEXT_LIMIT` settings.
   - Acceptance: provider foundation route test updated and passes.

9. **Extend REST API**: Summary endpoint + snapshot.
   - File: `apps/api/core/views.py`
   - Changes:
     - Import `MeetingSummary`, `MeetingSummarySerializer`, `request_summary_update`.
     - In `MeetingViewSet.snapshot`, include `summary`: latest summary serialized or `null`; keep `jobs` honest.
     - Add `@action(detail=True, methods=['get'], url_path='summary')` returning latest summary or 404/empty `{summary: null}`; choose one and test.
     - Add optional `@action(detail=True, methods=['post'], url_path='summary/refresh')` to queue manual refresh without command UI; returns `JobRunSerializer`, status 202.
   - Acceptance: reconnect snapshot has current summary status/content/error; no fake generated text.

10. **Update event query robustness**: Ensure summary events replay.
   - File: `apps/api/core/views.py`
   - Changes: snapshot events already include `payload__meeting_id`; ensure all summary events include `meeting_id`. Optionally include summary aggregate IDs in query.
   - Acceptance: `meeting.summary.queued/updated/failed` appear in snapshot events.

11. **Update frontend types/reducer only**: No command UI.
   - File: `apps/web/src/api.ts`
   - Changes: add `MeetingSummary` type and `summary: MeetingSummary | null` to `MeetingSnapshot`; add `getMeetingSummary(meetingId)` and optional `refreshMeetingSummary(meetingId)` helper, unused by UI unless existing pattern needs it.
   - File: `apps/web/src/meetingReducer.ts`
   - Changes: add `summary` to state; hydrate from snapshot; handle `meeting.summary.queued`, `meeting.summary.updated`, `meeting.summary.failed` payload `summary`; dedupe by id/revision; do not display promised AI if status queued/running/failed.
   - Acceptance: TypeScript build passes; reducer restores summary after reconnect.

12. **Optional honest display if existing panel exists**: Show status only, no command UI.
   - File: `apps/web/src/components/MeetingDashboard.tsx` or `apps/web/src/components/ArtifactPanel.tsx` if current layout already has intelligence section.
   - Changes: if summary panel already present/cheap, render latest summary text when `ready`; render `Queued/Running/Failed` status from snapshot otherwise. Do not add input/button unless already required.
   - Acceptance: UI never claims summary exists when `summary` null or failed.

13. **Backend tests**: Lock contract.
   - New File: `apps/api/core/tests/test_summary_workflow.py`
   - Changes: tests for:
     - transcript create queues `llm.summary_update` when threshold met; Celery called with queue `llm`; `meeting.summary.queued` outbox emitted.
     - queued summary appears in snapshot.
     - task success uses `OllamaProvider`, `retrieve_context`, saves ready `MeetingSummary`, succeeds job, records provider OK, emits `meeting.summary.updated`.
     - task provider failure/circuit marks summary failed/job failed or dead_letter, records provider degraded/down, emits `meeting.summary.failed`.
     - cross-workspace summary endpoint/refresh rejected via existing meeting permissions.
     - pending queued/running job prevents duplicate auto summary job.
   - Acceptance: `cd apps/api && python manage.py test core.tests.test_summary_workflow -v 1 --noinput` passes.

14. **Frontend reducer tests**: Snapshot/live summary contract.
   - File: `apps/web/src/phase12-smoke.test.ts` or new `apps/web/src/phase14-summary-reducer.test.ts`
   - Changes: assert `snapshotLoaded` hydrates `summary`; `eventReceived` updates summary for queued/updated/failed.
   - Acceptance: existing `npm run test:phase12` passes or new test script added safely.

15. **Validation commands**: Focused, CPU-safe.
   - Files: repo validation only.
   - Acceptance commands:
     - `python -m py_compile apps/api/core/models.py apps/api/core/serializers.py apps/api/core/services.py apps/api/core/tasks.py apps/api/core/views.py apps/api/core/summaries.py apps/api/config/settings.py`
     - `cd apps/api && python manage.py makemigrations --check --dry-run`
     - `cd apps/api && python manage.py test core.tests.test_summary_workflow core.tests.test_provider_jobs core.tests.test_provider_foundation core.tests.test_meeting_dashboard -v 1 --noinput`
     - `cd apps/web && npm run build`
     - `cd apps/web && npm run test:phase12`

## Files to Modify
- `apps/api/core/models.py` - add `MeetingSummary` checkpoint model.
- `apps/api/core/serializers.py` - add `MeetingSummarySerializer`.
- `apps/api/core/services.py` - add summary queue service and transcript trigger.
- `apps/api/core/tasks.py` - add async `update_meeting_summary` task.
- `apps/api/core/views.py` - add summary snapshot field and summary/refresh actions.
- `apps/api/config/settings.py` - add Celery route and summary bounds settings.
- `apps/web/src/api.ts` - add summary type/API contract.
- `apps/web/src/meetingReducer.ts` - hydrate/update summary from snapshot/events.
- `apps/web/src/components/MeetingDashboard.tsx` - optional honest read-only summary display.
- `apps/api/core/tests/test_provider_foundation.py` - expect new llm queue route.
- `apps/api/core/tests/test_meeting_dashboard.py` - expect snapshot summary key if needed.
- `apps/web/src/phase12-smoke.test.ts` - extend reducer smoke if no new test file.

## New Files
- `apps/api/core/migrations/0004_meetingsummary.py` - summary checkpoint table.
- `apps/api/core/summaries.py` - prompt building/parsing helpers.
- `apps/api/core/tests/test_summary_workflow.py` - backend summary workflow tests.
- `apps/web/src/phase14-summary-reducer.test.ts` - optional focused frontend reducer test.

## Dependencies
- Tasks 2-3 depend on Task 1.
- Tasks 5, 7, 9 depend on Tasks 1 and 3.
- Task 6 depends on Task 5.
- Task 7 depends on Task 4 and Task 5.
- Task 8 must land before task execution validation.
- Tasks 11-12 depend on Task 9 response/event contract.
- Tests depend on implementation tasks and final event payload names.

## Risks
- `D:\Khanect Command\context.md` missing during inspection; plan uses repo docs, Phase 14 handoff, current code.
- Auto-summary every segment can overload CPU Ollama. Use default threshold 3 and duplicate-job guard.
- Ollama may return non-JSON. Parser must keep raw text, not fail whole summary if text present.
- Prompt may leak too much context. Cap segments/context chars; store only chunk ids/snippets in `context_refs`.
- Provider circuit open should mark summary/job failed honestly; no silent fallback/fake summary.
- Transaction timing matters. Queue Celery on commit only.
- Existing generic `/generate/` remains separate; avoid double-writing summary from generic llm jobs unless explicitly added later.
- No command UI in 14-02. Backend refresh endpoint okay if unused; frontend should not add prompt/button unless product asks.

## Validation Contract
- Creating qualifying transcript segment stores segment first, emits `transcript.segment.created`, then creates `MeetingSummary(status='queued')`, `JobRun(job_type='llm.summary_update', provider='ollama')`, and `meeting.summary.queued` outbox event.
- Summary work runs only in Celery `llm` queue via `core.update_meeting_summary`.
- Worker uses existing `OllamaProvider` and `assert_provider_available/record_provider_success/record_provider_failure`.
- Worker retrieves context through existing `retrieve_context()` and stores used context refs on summary.
- Success emits `meeting.summary.updated`; failure emits `meeting.summary.failed`; all payloads include `meeting_id` and serialized summary/job ids.
- REST snapshot includes `summary` as latest checkpoint or `null`; queued/running/failed statuses visible honestly.
- Reconnect via snapshot can restore latest summary without WebSocket history.
- No command UI or fake AI latency claims added.
