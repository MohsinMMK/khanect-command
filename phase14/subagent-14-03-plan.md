# Implementation Plan

## Goal
Add backend-only meeting command endpoint that stores commands first, queues async CPU-safe processing, and exposes command/job state in snapshots and job lists.

## Validation Contract
- `POST /api/meetings/{id}/commands/` returns `202` with stored command; existing `Idempotency-Key` middleware prevents duplicates.
- Command row + `JobRun(job_type='command.process')` + `command.queued` outbox event are committed before Celery enqueue.
- `JobRun.input.meeting_id` and `JobRun.input.command_id` always set, so `/api/jobs/?meeting=<id>` and snapshot show command jobs.
- Snapshot includes `commands: MeetingCommand[]`, existing `jobs`, and command events.
- `core.process_meeting_command` routes on `llm` queue with short time limits; it does no long provider work itself.
- 14-03 has no frontend command UX. Only backend contract/types/reducer support if needed.
- Initial router is deterministic/rule-based: `summary_refresh`, `research_search`, `artifact_request`, or honest `unsupported`.
- All command events include `meeting_id`: `command.queued`, `command.running`, `command.completed`, `command.failed`.

## Tasks
1. **Add durable command model**: store source command before work.
   - File: `apps/api/core/models.py`
   - Changes: add `MeetingCommand(TimestampedModel)` near intelligence models.
     - Fields: UUID `id`; FK `workspace`; FK `meeting` related_name `commands`; nullable FK `job` to `JobRun` related_name `meeting_commands`; nullable FK `transcript_segment`; `source` choices `typed/voice/manual/agent` default `typed`; `status` choices `queued/running/completed/failed/unsupported` default `queued`; `command_text`; `intent` choices `unknown/summary_refresh/research_search/artifact_request` default `unknown`; `parameters`, `result`, `metadata` JSON; `error_message` blank.
     - Indexes: `(workspace, meeting, created_at)`, `(workspace, meeting, status)`, `(workspace, meeting, intent)`.
   - Acceptance: `python -m py_compile apps/api/core/models.py` passes.

2. **Add migration**: create command table only.
   - File: `apps/api/core/migrations/0005_meetingcommand.py`
   - Changes: depends on `0004_meetingsummary`; creates `MeetingCommand` with indexes.
   - Acceptance: `cd apps/api && python manage.py makemigrations --check --dry-run` clean.

3. **Add serializers**: read command state; validate submit body.
   - File: `apps/api/core/serializers.py`
   - Changes: import `MeetingCommand`; add `MeetingCommandSerializer` read-only all model fields; add `CommandSubmitSerializer` with `text` or `command_text`, `source`, optional `transcript_segment`; trim, require non-empty, enforce `settings.COMMAND_MAX_CHARS`.
   - Acceptance: client cannot spoof workspace/job/status/result; blank/oversized text rejected.

4. **Add deterministic parser**: CPU-cheap command routing.
   - New File: `apps/api/core/commands.py`
   - Changes: add `parse_meeting_command(text)` returning `{intent, parameters}`.
     - Summary keywords -> `summary_refresh`.
     - `research/search/look up/find sources` -> `research_search` with bounded query.
     - `mermaid/diagram/chart/slides/pptx/deck` -> `artifact_request` with `kind` mapped to `mermaid/chart/pptx`, bounded title.
     - Otherwise `unknown`.
   - Acceptance: pure unit tests cover parser; no DB/provider calls.

5. **Add command queue service**: transaction + enqueue on commit.
   - File: `apps/api/core/services.py`
   - Changes: import `MeetingCommand`; add `serialize_command_payload(command)` and `request_meeting_command(...)`.
     - Create `JobRun(provider='local-router', job_type='command.process', input={meeting_id, command_text, source})`.
     - Create `MeetingCommand(status='queued', job=job, ...)`.
     - Add `command_id` to job input.
     - Emit `command.queued` with serialized command.
     - `transaction.on_commit()` enqueues `process_meeting_command.apply_async(args=[command_id, job_id], queue='llm')`.
   - Acceptance: one request creates one command, one job, one outbox event, one post-commit enqueue.

6. **Add command task**: update state and dispatch child jobs.
   - File: `apps/api/core/tasks.py`
   - Changes: add `@app.task(name='core.process_meeting_command')`.
     - Validate job belongs to command/workspace/meeting.
     - `start_job`; command -> `running`; emit `command.running`.
     - Parse command.
     - `summary_refresh`: call `request_summary_update(trigger='command', source=MeetingSummary.Source.MANUAL)`.
     - `research_search`: call `request_research_search(query=...)`.
     - `artifact_request`: create `GeneratedArtifact`, call `request_artifact`.
     - `unknown`: command -> `unsupported`; `succeed_job` with unsupported output; emit `command.completed`.
     - Success: command -> `completed`, save `intent/parameters/result`; `succeed_job`; emit `command.completed`.
     - Failure: command -> `failed`, save error; `fail_job`; emit `command.failed`; re-raise.
   - Acceptance: task only routes/enqueues; child summary/research/artifact jobs do heavy work on existing queues.

7. **Route task and limits**: make CPU safety explicit.
   - File: `apps/api/config/settings.py`
   - Changes: add `COMMAND_MAX_CHARS=2000`, `COMMAND_TASK_SOFT_TIME_LIMIT_SECONDS=20`, `COMMAND_TASK_TIME_LIMIT_SECONDS=30`; route `core.process_meeting_command` to `llm`; add Celery annotations for command time limits.
   - Acceptance: route/annotation visible in settings and covered by provider foundation test.

8. **Add API endpoint + read viewset**: backend command contract.
   - File: `apps/api/core/views.py`
   - Changes:
     - Import `MeetingCommand`, `MeetingCommandSerializer`, `CommandSubmitSerializer`, `request_meeting_command`.
     - Add `MeetingViewSet.commands` POST action at `/api/meetings/{id}/commands/`.
     - Validate optional `transcript_segment` belongs to same workspace+meeting.
     - Allow ended meetings; commands can be post-meeting summary/deck requests.
     - Return `MeetingCommandSerializer(command).data`, `202`.
     - Add read-only `MeetingCommandViewSet` with `?meeting=` filter.
   - Acceptance: own meeting queues command; cross-workspace meeting 404; wrong segment 403/400; `/api/commands/?meeting=` lists own rows.

9. **Register route**: expose command list.
   - File: `apps/api/core/urls.py`
   - Changes: import/register `commands` route with `MeetingCommandViewSet`.
   - Acceptance: `/api/commands/` exists; nested submit path unchanged.

10. **Extend snapshot**: reconnect sees commands.
    - File: `apps/api/core/views.py`
    - Changes: in `snapshot`, query latest 100 commands; include `commands`; event query already catches `payload__meeting_id`, but command events must include it.
    - Acceptance: snapshot returns `commands: []` when none; after submit includes command and command job.

11. **Update frontend contract only**: no command UI.
    - File: `apps/web/src/api.ts`
    - Changes: add `MeetingCommand` type; add `commands` to `MeetingSnapshot`; optionally add `submitMeetingCommand()` helper for 14-04 but do not wire UI.
    - File: `apps/web/src/meetingReducer.ts`
    - Changes: add `commands` state; hydrate from snapshot; handle command events by merging `payload.command`; do not add input/button.
    - Acceptance: `npm run build` and reducer smoke pass; UI has no new command control.

12. **Add backend tests**: lock command behavior.
    - New File: `apps/api/core/tests/test_command_jobs.py`
    - Changes: tests for:
      - submit endpoint creates `MeetingCommand`, `JobRun`, `command.queued`, post-commit enqueue on `llm`, idempotent replay no duplicate.
      - snapshot includes `commands`, command job in `jobs`, command event in `events`; `/api/jobs/?meeting=` includes command job.
      - cross-workspace meeting rejected; cross-meeting transcript segment rejected.
      - parser maps summary/research/artifact/unknown.
      - task success dispatches summary/research/artifact child job and emits `command.completed`.
      - unsupported command succeeds command job with status `unsupported`, no child job.
      - task failure marks command failed, job failed/dead-letter eligible, emits `command.failed`.
   - Acceptance: `cd apps/api && python manage.py test core.tests.test_command_jobs -v 1 --noinput` passes.

13. **Update existing tests**: reflect new route and snapshot key.
    - Files: `apps/api/core/tests/test_provider_foundation.py`, `apps/api/core/tests/test_meeting_dashboard.py`, frontend reducer smoke test file.
    - Changes: assert `core.process_meeting_command` route/annotation; snapshot includes `commands`; frontend reducer hydrates/updates commands.
    - Acceptance: existing focused suites pass.

14. **Run validation**: focused, CPU-safe.
    - Files: repo validation only.
    - Acceptance commands:
      - `python -m py_compile apps/api/core/models.py apps/api/core/serializers.py apps/api/core/services.py apps/api/core/tasks.py apps/api/core/views.py apps/api/core/commands.py apps/api/config/settings.py`
      - `cd apps/api && python manage.py makemigrations --check --dry-run`
      - `cd apps/api && python manage.py test core.tests.test_command_jobs core.tests.test_summary_workflow core.tests.test_provider_jobs core.tests.test_provider_foundation core.tests.test_meeting_dashboard -v 1 --noinput`
      - `cd apps/web && npm run build`
      - `cd apps/web && npm run test:phase12`

## Files to Modify
- `apps/api/core/models.py` - add `MeetingCommand`.
- `apps/api/core/serializers.py` - add command serializers.
- `apps/api/core/services.py` - add command serialization and queue service.
- `apps/api/core/tasks.py` - add command processor task.
- `apps/api/core/views.py` - add nested command submit action, read-only command viewset, snapshot field.
- `apps/api/core/urls.py` - register `commands` route.
- `apps/api/config/settings.py` - add command size/time limits and Celery route.
- `apps/api/core/tests/test_provider_foundation.py` - assert command route/time limits.
- `apps/api/core/tests/test_meeting_dashboard.py` - assert snapshot `commands` key if needed.
- `apps/web/src/api.ts` - add command type/snapshot contract.
- `apps/web/src/meetingReducer.ts` - hydrate/update commands only.

## New Files
- `apps/api/core/migrations/0005_meetingcommand.py` - command table migration.
- `apps/api/core/commands.py` - deterministic parser/router helpers.
- `apps/api/core/tests/test_command_jobs.py` - command endpoint/task contract tests.
- `apps/web/src/phase14-command-reducer.test.ts` - optional reducer test if existing smoke file becomes crowded.

## Dependencies
- Task 2 depends on Task 1.
- Tasks 3, 5, 8, 10 depend on Task 1.
- Task 6 depends on Tasks 4 and 5.
- Task 7 must land before task validation.
- Task 9 depends on Task 8.
- Task 11 depends on Task 10 contract.
- Task 12 depends on Tasks 1-10.

## Risks
- Route name conflict: `MeetingViewSet.commands` nested action and `commands` router can coexist, but verify DRF URL names.
- Running command task on `llm` queue may wait behind summary/Ollama jobs; safe for CPU, slower for command acknowledgement. Endpoint still returns after DB commit/enqueue.
- Child-job idempotency: command replay idempotent via endpoint key; task retry could enqueue duplicate child jobs unless result/status guard prevents reprocessing completed commands. Add early return when command status already `completed/unsupported` with result.
- Artifact title/kind extraction may be crude. Keep deterministic and honest; improve with AI classifier later.
- `request_summary_update()` dedupes pending summaries; command result must handle returned existing summary/job.
- Failure after child job enqueue but before command completion can duplicate child jobs on retry. Mitigate by saving command `result` immediately after child job creation and checking it on retry.
- No rate limiting exists yet despite PRD. 14-03 should validate max length and rely on auth/idempotency; rate limits remain future work.
