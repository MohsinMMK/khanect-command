# Phase 14 14-03 Context — Command Job Endpoint + Queue

## Scope
- User request: build local context for `14-03` command job endpoint and queue. Inspect planning docs, current services/tasks/views/tests/models after `14-02`. No code edits except this handoff.
- Current repo state: `14-02` complete. Summary workflow exists. No command-specific model, endpoint, task, serializer, frontend type, or tests found.

## Product/planning evidence
- `.planning/STATE.md:7-16,64-75,89`: Phase 14 in progress; `14-02` summary workflow completed; pending todo is `14-03`: command job endpoint and queue.
- `.planning/ROADMAP.md:64-76`: Phase 14 goal: transcript becomes summaries, decisions, actions, command jobs. Success criterion 3: command jobs run from meeting UI with visible status. Plans: `14-03` backend command endpoint/queue, `14-04` frontend command UX, `14-05` intelligence workflow tests.
- `.planning/REQUIREMENTS.md:31-34`: `INTEL-04`: user can request AI command jobs from meeting UI.
- `docs/product/PRD.md:103-108`: MVP goals include detecting commands, decisions, action items, research requests; dispatch tasks; preserve summaries/decisions/actions/memory.
- `docs/product/PRD.md:129-140`: vertical slice includes typed/spoken command like Mermaid diagram; orchestrator detects command, starts workflow, saves artifact, UI updates.
- `docs/product/PRD.md:241-249`: transcript processing flow classifies intent (`Command`, `Research request`, `Artifact request`, `Decision`, `Action item`, etc.), retrieves context, updates summary, dispatches task, stores workflow/output, broadcasts activity.
- `docs/product/PRD.md:362-376`: command detection target <3s after segment receipt; reliability rule: data first, events second, AI third, UI honest; append-only storage for commands/workflow events; idempotency keys for commands; background jobs with retries/dead-letter; reconnect via snapshot; CPU queues with backpressure.
- `docs/product/PRD.md:464`: planned endpoint shape includes `POST /api/meetings/{id}/commands/`.
- `docs/product/PRD.md:494`: client event name listed as `command.submitted`.
- `docs/product/PRD.md:530-538`: command input examples: summarize decisions, research pricing, create Mermaid, prepare slide deck, capture action item.
- `docs/product/PRD.md:754-761`: acceptance includes backend detects typed command, research agent can run/save result, diagram/slide workflows, all runs stored with status/errors, duplicate command submission with same idempotency key creates no duplicate jobs.
- `AGENTS.md:29-36`: reliability requirements include idempotency keys for commands, named queues (`stt`, `llm`, `research`, `artifacts`, `outbox`, `maintenance`), provider health/circuit breakers, raw data before AI.

## Current backend shape after 14-02

### Durable models
- `apps/api/core/models.py:30-39` `Meeting`: UUID, workspace FK, status active/ended/archived.
- `models.py:43-59` `TranscriptSegment`: durable transcript rows with workspace/meeting/source/timing/revision.
- `models.py:114-145` `MeetingDecision`: durable decision rows; status/source fields; indexes by workspace/meeting/created_at and status.
- `models.py:147-180` `ActionItem`: durable action item rows; status/source/owner/due/completed; indexes by workspace/meeting/created_at and status.
- `models.py:182-235` `MeetingSummary`: durable summary checkpoints with status `queued|running|ready|failed`, source `auto|manual`, revision, summary text, key points, open questions, context refs, transcript range, model/error metadata. Indexes by workspace/meeting/revision and status.
- `models.py:237-250` `OutboxEvent`: durable event rows; payload JSON; publish metadata.
- `models.py:252-280` `JobRun`: generic job lifecycle with status `queued|running|succeeded|failed|dead_letter`, provider, attempts/max_attempts, input/output, timestamps.
- No `MeetingCommand`, `CommandJob`, `WorkflowRun`, `AgentRun`, or `ToolCall` model exists.

### Service/event patterns
- `apps/api/core/services.py:19-68`: `emit_event()` creates `OutboxEvent`, then `publish_event_after_commit()` pushes best-effort Channels message after DB commit. Durable row is source of truth.
- `services.py:80-101`: `serialize_summary_payload()` returns full snapshot-safe summary payload; command should get similar serializer helper if events include command object.
- `services.py:105-156` `request_summary_update()` pattern:
  - transactional; locks meeting row via `select_for_update()` to reduce duplicate races;
  - returns existing queued/running summary if present;
  - creates `JobRun` first, then domain row (`MeetingSummary`) before enqueue;
  - writes `summary_id` into `job.input`;
  - emits `meeting.summary.queued` with `meeting_id`, `summary_id`, `job_id`, serialized summary;
  - uses `transaction.on_commit()` before `update_meeting_summary.apply_async(..., queue="llm")`.
- `services.py:160-187` `create_transcript_segment()` pattern:
  - stores transcript first;
  - emits `transcript.segment.created` with full segment payload;
  - triggers summary only after row/event, gated by `SUMMARY_TRIGGER_SEGMENT_COUNT`.
- `services.py:298-317` `request_artifact()` creates `JobRun`, marks artifact queued, emits `artifact.queued`, queues `generate_artifact.delay(...)`. Note: no `on_commit()` here; summary path is safer pattern for new command work.
- `services.py:339-361` `request_audio_transcription()` creates `JobRun`, emits `audio_chunk.queued`, queues `transcribe_audio_chunk` on `stt`.
- `services.py:364-381` `request_llm_generation()` existing generic meeting `/generate/` service: creates `JobRun(job_type="llm.{purpose}", provider="ollama", input={meeting_id,prompt,purpose})`, emits `llm.queued`, queues `core.generate_with_ollama` on `llm`. It does not persist a domain command row or classify/route workflows.
- `services.py:384-401` `request_research_search()` creates `JobRun(job_type="research.search", provider="searxng")`, emits `research.queued`, queues `core.run_searxng_search` on `research`.

### Celery task patterns
- `apps/api/core/tasks.py:90-132` `generate_with_ollama(job_id)`:
  - `start_job(job)`, `assert_provider_available("ollama")`, call `OllamaProvider().generate(prompt)`;
  - on success: `record_provider_success`, `succeed_job`, emit `llm.completed` with `job_id`, `meeting_id`, output;
  - on failure: `record_provider_failure`, `fail_job`, emit `llm.failed`, re-raise.
- `tasks.py:135-216` `update_meeting_summary(summary_id, job_id)`:
  - loads summary/job, validates job belongs to summary/workspace/meeting;
  - starts job and marks domain row `running`;
  - checks Ollama circuit, builds bounded prompt, calls provider;
  - on success: stores domain data, marks `ready`, succeeds job, emits `meeting.summary.updated` with serialized summary;
  - on failure/circuit: marks summary `failed`, fails job (dead-letter if attempts exhausted), emits `meeting.summary.failed`, re-raises.
- `tasks.py:219-260` `run_searxng_search(job_id)` uses same provider/job/event pattern for research.
- `tasks.py:264-307` `generate_artifact(artifact_id, job_id)` uses domain row + `JobRun`, emits artifact ready/failed.

### Job lifecycle helpers
- `apps/api/core/jobs.py:9-16` `start_job()`: status running, started_at, attempts += 1.
- `jobs.py:19-25` `succeed_job()`: status succeeded, output, finished_at.
- `jobs.py:28-51` `fail_job()`: status failed unless attempts >= max_attempts then dead_letter, last_error, finished_at; optional generic event.

### Routes/settings
- `apps/api/config/settings.py:84-92` `CELERY_TASK_ROUTES` currently:
  - `core.generate_artifact` -> `artifacts`
  - `core.generate_with_ollama` -> `llm`
  - `core.update_meeting_summary` -> `llm`
  - `core.health_probe` -> `maintenance`
  - `core.run_searxng_search` -> `research`
  - `core.transcribe_audio_chunk` -> `stt`
- `settings.py:119-122`: summary prompt caps: trigger count 3, max 30 segments, max 5 context chunks, prompt char limit 12000.
- No command settings exist yet. Add small caps if needed: command text max chars, prompt max chars, context limit.

### Views/API patterns
- `apps/api/core/views.py:189-268` `MeetingViewSet` has meeting detail actions:
  - `POST /api/meetings/{id}/end/` ends meeting and emits `meeting.ended`.
  - `GET /api/meetings/{id}/snapshot/` returns meeting, segments, artifacts, jobs, decisions, action_items, latest summary, events.
  - `POST /api/meetings/{id}/summary/` queues manual summary refresh, returns `MeetingSummarySerializer`, status 202.
  - `POST /api/meetings/{id}/generate/` queues generic Ollama job, returns `JobRunSerializer`, status 202.
  - `POST /api/meetings/{id}/research/` queues SearXNG job, returns `JobRunSerializer`, status 202.
- `views.py:212-238` snapshot event replay filter includes `payload__meeting_id=str(meeting.id)`, so command events must include `meeting_id` in payload to replay.
- `views.py:331-367` decision/action viewsets validate active workspace and optional transcript segment belongs to same workspace/meeting. Use same workspace enforcement for commands.
- `views.py:388-399` `JobRunViewSet` filters `?meeting=` via `input__meeting_id`.
- `apps/api/core/urls.py:18-30`: router registers meetings, transcript-segments, context-uploads, audio-chunks, artifacts, decisions, action-items, jobs, provider-health. Detail action under `MeetingViewSet` is enough for `/api/meetings/{id}/commands/`; separate viewset only needed if listing command rows outside snapshot.

### Serializers
- `apps/api/core/serializers.py:135-162` `MeetingSummarySerializer` is read-only all fields. Command row should have read-only serializer for snapshot/events; endpoint should validate request payload separately or with a small input serializer.
- `serializers.py:165-168` `JobRunSerializer` read-only all fields.

## Current frontend state
- `apps/web/src/api.ts:78-101`: `MeetingSummary` type exists.
- `api.ts:119-128`: `MeetingSnapshot` includes `decisions`, `action_items`, `summary`, `events`.
- `api.ts:240-283`: client has `getMeetingSnapshot()`, `createTranscriptSegment()`, `requestArtifact()`, `listJobs()`, `listArtifacts()`. No command API helper/type yet.
- `apps/web/src/meetingReducer.ts:1-132`: reducer state includes summary, decisions, actionItems, jobs; handles `transcript.segment.created`, `decision.created`, `action_item.created`, `meeting.summary.queued/updated/failed`. No command handling.
- `apps/web/src/components/MeetingDashboard.tsx:1-126`: UI has transcript, activity, jobs, artifacts. No command input. `14-04` explicitly covers frontend command UX, so `14-03` can avoid UI changes except types/reducer if snapshot contract changes.
- `apps/web/src/phase12-smoke.test.ts:1-201`: reducer smoke covers decisions/actions/summary snapshot and events, stale summary guard. No command tests.

## Existing tests relevant to 14-03
- `apps/api/core/tests/test_provider_jobs.py:25-48`: `/api/meetings/{id}/generate/` queues `llm.summary`, calls `generate_with_ollama.apply_async(... queue="llm")`, emits `llm.queued`.
- `test_provider_jobs.py:50-69`: `/research/` queues `research.search` on `research`, emits `research.queued`.
- `test_provider_jobs.py:71-76`: provider job detail endpoints reject cross-workspace meetings with 404.
- `test_provider_jobs.py:78-103`: `generate_with_ollama` success updates `JobRun`, provider health, outbox.
- `test_provider_jobs.py:105-124`: `run_searxng_search` failure updates job/provider/outbox.
- `apps/api/core/tests/test_provider_foundation.py:13-21`: queue route test must be updated if adding `core.run_meeting_command` route.
- `test_provider_foundation.py:85-110`: job lifecycle dead-letter behavior.
- `apps/api/core/tests/test_summary_workflow.py:28-54`: transcript threshold queues summary job on `llm`, outbox event, snapshot summary visibility.
- `test_summary_workflow.py:56-100`: summary task success uses transcript/context/provider, records provider OK, emits update.
- `test_summary_workflow.py:121-141`: provider failure marks summary/job/provider and emits failed event.
- `test_summary_workflow.py:143-158`: circuit open marks failed without provider call.
- `test_summary_workflow.py:160-167`: mismatched job validation raises.
- `test_summary_workflow.py:169-184`: manual summary endpoint workspace-scoped and dedupes pending.
- `apps/api/core/tests/test_meeting_dashboard.py:22-51`: idempotency middleware prevents duplicate meeting creation with same key.
- `test_meeting_dashboard.py:89-111`: snapshot includes artifact/job/events and jobs filter works.

## Important constraints/risk signals
- CPU-only Hostinger KVM 2, no GPU. LLM tasks must be bounded and queued on `llm`; do not add always-on large models or synchronous provider calls.
- `14-04` is frontend command UX. Keep `14-03` backend-focused: endpoint, durable data, queue, snapshot/events; optional frontend type only if snapshot adds commands.
- Do not add Agno orchestration yet unless already present; no Agno code found in current app. Broad workflow engine would be too large for 14-03.
- Existing generic `/generate/` is not enough for command requirement because command text lives only in `JobRun.input`; PRD/reliability says commands should be append-only source-of-truth and idempotent.
- Snapshot event replay relies on `payload.meeting_id`; all command events must include it.
- Use `transaction.on_commit()` for Celery enqueue, matching summary path; avoids worker reading uncommitted command row.
- Workspace scoping: `MeetingViewSet.get_object()` already limits meetings by owner. If command references transcript segment, validate workspace/meeting like decision/action views.
- Ended meetings: transcript/audio reject ended; artifacts and summary allow ended. For typed command endpoint, allowing ended meetings is likely useful for post-meeting commands (summaries, artifacts). If product wants live-only, planner should decide explicitly.
- Idempotency is middleware-based via `Idempotency-Key`/`HTTP_IDEMPOTENCY_KEY`; endpoint does not need custom unique key unless adding explicit `client_request_id`.
- Job failure can become `dead_letter`; domain command status should probably stay `failed` with `job.status` conveying dead-letter, unless adding domain `dead_letter` status. Existing summary model uses only failed.

## Smallest safe design for 14-03

### Backend data model
Add new `MeetingCommand(TimestampedModel)` table, not just generic `JobRun`:
- `id` UUID primary key.
- `workspace` FK, `meeting` FK, nullable `job` FK to `JobRun`.
- `text` TextField or `command_text` TextField.
- `source` choices: `typed`, `voice`, `manual`, `agent_inference`; default `typed`.
- `status` choices: `queued`, `running`, `ready`, `failed`; default `queued`.
- `intent` CharField blank (`summary`, `research`, `artifact`, `decision`, `action_item`, `unknown`, etc.).
- `result_text` TextField blank.
- `result` JSONField default dict/list for structured LLM output/suggestions.
- `context_refs` JSONField default list.
- `model_name`, `error_message`, `metadata`.
- Optional FK `transcript_segment` if command came from voice/transcript later.
- Indexes: `(workspace, meeting, -created_at)` and `(workspace, meeting, status)`.
- Migration depends on `0004_meetingsummary.py`; new table only, no data backfill.

Rationale: satisfies append-only command storage and visible status without overloading `JobRun` as domain record.

### Serializer + payload helper
- Add `MeetingCommandSerializer`, read-only all fields.
- Add `serialize_command_payload(command)` in services mirroring summary payload.

### Service
Add `request_meeting_command(workspace, meeting, text, source="typed", transcript_segment=None) -> MeetingCommand`:
- `@transaction.atomic`.
- Validate trimmed text non-empty; cap length (`COMMAND_TEXT_MAX_CHARS`, e.g. 4000) before provider prompt.
- Create `JobRun(workspace=workspace, job_type="llm.command", provider="ollama", input={meeting_id, command_text, source, transcript_segment_id})`.
- Create `MeetingCommand(status=queued, job=job, ...)`.
- Add `command_id` to `job.input`, save.
- Emit `meeting.command.queued` or `command.queued` with `meeting_id`, `command_id`, `job_id`, `command` serialized. Prefer `meeting.command.*` to match `meeting.summary.*` naming.
- `transaction.on_commit(lambda: run_meeting_command.apply_async(args=[command.id, job.id], queue="llm"))`.
- No duplicate pending guard by text unless explicit product request; idempotency header handles accidental double submits. Users may intentionally ask multiple commands.

### Task
Add `@app.task(name="core.run_meeting_command")` on `llm` queue:
- Load command with workspace/meeting/job; validate job workspace/meeting/command_id match command.
- `start_job(job)` and set command `running`; optionally emit `meeting.command.running` for UI honesty.
- `assert_provider_available("ollama")`.
- Build bounded command prompt using:
  - command text;
  - latest summary if any;
  - recent transcript segments (reuse `SUMMARY_MAX_SEGMENTS` or new `COMMAND_MAX_SEGMENTS`, default 20-30);
  - decisions/actions;
  - `retrieve_context(workspace, command.text, limit=COMMAND_CONTEXT_LIMIT)`.
- Ask Ollama for strict JSON only: `{intent, response_text, suggested_actions, artifact_request, research_query, decision, action_item}`. Keep this first version advisory; do not mutate decisions/actions/artifacts/research automatically unless planner chooses a narrower command router.
- Parse JSON with fallback to raw `response_text` like summary parser.
- On success: save intent/result_text/result/context_refs/model/status ready, `record_provider_success`, `succeed_job`, emit `meeting.command.updated` with serialized command.
- On failure/circuit: save status failed/error, `record_provider_failure`, `fail_job`, emit `meeting.command.failed` with serialized command + error, re-raise.

Why advisory first: smallest backend command job that truly queues AI work, persists status/output, and supports visible UI. Avoids hidden side effects or broad orchestration before Agno/workflow layer exists. Follow-up can route recognized intents to `request_summary_update`, `request_research_search`, `request_artifact`, or create decision/action records.

### API endpoint
In `MeetingViewSet`:
- Add `@action(detail=True, methods=["post"], url_path="commands")`.
- Request body: `{ "text": "...", "source": "typed" }` (allow `command` alias if desired).
- Validate text required and source among allowed values.
- Return `MeetingCommandSerializer(command).data`, status 202.
- Because `MeetingViewSet.get_object()` is workspace-scoped, cross-workspace returns 404. No client-supplied workspace.
- Optional `GET /api/meetings/{id}/commands/` cannot share same action path+method if post-only action can accept `methods=["get","post"]`; but smallest for 14-03 can rely on snapshot for listing. If adding GET, return latest 100 commands.

### Snapshot/events
- Extend `snapshot()` with `commands`: latest `MeetingCommand` rows for meeting (e.g. 100 newest sorted desc or chronological if UI wants feed). Serializer many.
- Existing `jobs` filter picks command jobs because `job.input.meeting_id` exists.
- Existing events filter catches command events if payload includes `meeting_id`.

### Settings/routes
- Add `"core.run_meeting_command": {"queue": "llm"}` to `CELERY_TASK_ROUTES`.
- Add bounds: `COMMAND_TEXT_MAX_CHARS` (e.g. 4000), `COMMAND_MAX_SEGMENTS` (e.g. 20), `COMMAND_CONTEXT_LIMIT` (e.g. 5), `COMMAND_PROMPT_CHAR_LIMIT` (e.g. 12000). Keep CPU-safe.

### Frontend contract for 14-03
- If snapshot gains `commands`, update `apps/web/src/api.ts` type definitions and `MeetingSnapshot`.
- If reducer needs no UI, still add `commands` to state and handle `meeting.command.queued|updated|failed` so reconnect/live contract is ready for `14-04`.
- Do not build command input UX in 14-03 unless planner intentionally overlaps with 14-04.

## Suggested tests for implementation agent
- New backend test file `apps/api/core/tests/test_command_workflow.py`:
  1. `POST /api/meetings/{id}/commands/` creates `MeetingCommand(status=queued)`, `JobRun(job_type="llm.command", provider="ollama")`, emits queued event, calls `run_meeting_command.apply_async(..., queue="llm")`, returns 202 serialized command.
  2. Same endpoint rejects empty text with 400 and cross-workspace meeting with 404.
  3. Idempotency: same `HTTP_IDEMPOTENCY_KEY` replay returns same command and only one row/job (middleware already tested but lock contract for commands).
  4. Snapshot includes `commands` and command jobs; events include command queued/updated/failed because payload has `meeting_id`.
  5. Task success: mocked `OllamaProvider` returns JSON; command ready, job succeeded, provider OK, event emitted.
  6. Task non-JSON fallback stores raw response as `result_text`, still ready.
  7. Task provider failure/circuit marks command failed, job failed/dead-letter per attempts, provider degraded/down, failed event emitted.
  8. Mismatched job id raises and does not mutate wrong job.
- Update `test_provider_foundation.py` queue route assertion for `core.run_meeting_command` -> `llm`.
- Update `test_meeting_dashboard.py` snapshot keys if strict assertions added.
- Optional frontend smoke: snapshot hydrates commands; live command event updates/dedupes by id; stale status not a big issue unless revisions added.

## Validation commands
- Backend compile:
  - `python -m py_compile apps/api/core/models.py apps/api/core/serializers.py apps/api/core/services.py apps/api/core/tasks.py apps/api/core/views.py apps/api/config/settings.py apps/api/core/tests/test_command_workflow.py`
- Migrations:
  - `cd apps/api && python manage.py makemigrations --check --dry-run`
- Focused Django tests:
  - `cd apps/api && python manage.py test core.tests.test_command_workflow core.tests.test_provider_foundation core.tests.test_provider_jobs core.tests.test_summary_workflow core.tests.test_meeting_dashboard -v 1 --noinput`
- Frontend if touched:
  - `cd apps/web && npm run test:phase12`
  - `cd apps/web && npm run build`

## Open decisions for planner
- Should command task only classify/respond advisory, or should it dispatch specific existing workflows immediately? Smallest safe answer: advisory only in 14-03; dispatch routing later.
- Should commands be allowed after meeting ended? Suggested yes for post-meeting summaries/artifacts; transcript/audio remain blocked.
- Event naming: recommend `meeting.command.queued`, `meeting.command.updated`, `meeting.command.failed` for consistency with summary.
- Endpoint response: recommend returning `MeetingCommandSerializer` 202 rather than `JobRunSerializer`, because domain command row is visible status source. Include `job` field for linking.
