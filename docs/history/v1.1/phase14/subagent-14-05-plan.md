# Implementation Plan

## Goal
Add focused Phase 14 intelligence workflow tests that prove summaries, decisions/actions, commands, jobs, snapshots, and live-event payloads work together without workspace leaks or misleading state.

## Tasks
1. **Add shared intelligence workflow test fixture**: Create one backend test class setup with two users/workspaces, active workspace switch, two meetings, context upload/chunks, transcript segments, decision, action item, and authenticated client helpers.
   - File: `apps/api/core/tests/test_intelligence_workflows.py`
   - Changes: New `TestCase` class, `post_json()` helper, patch Celery enqueue calls where tests create queued jobs.
   - Acceptance: `python manage.py test core.tests.test_intelligence_workflows -v 2 --noinput` discovers tests and setup creates no cross-workspace rows.

2. **Test summary prompt includes full intelligence context**: Verify `collect_summary_inputs()` and `build_summary_prompt()` include transcript, prior ready summary, decisions, action items, and retrieved context, while excluding other-workspace/other-meeting data.
   - File: `apps/api/core/tests/test_intelligence_workflows.py`
   - Changes: Add `test_summary_prompt_uses_transcript_context_decisions_actions_and_previous_summary`.
   - Acceptance: Assertions cover prompt text for meeting title, latest transcript, decision title/description, action owner/status, prior summary text, context chunk text; assert foreign workspace/meeting strings absent.

3. **Test transcript threshold queues summary after decision/action context exists**: Create segments through `create_transcript_segment()` under `SUMMARY_TRIGGER_SEGMENT_COUNT=2`; confirm single `MeetingSummary`, `JobRun`, queued event, and snapshot fields include summary plus existing decisions/actions.
   - File: `apps/api/core/tests/test_intelligence_workflows.py`
   - Changes: Add `test_transcript_threshold_summary_snapshot_contains_intelligence_state` with `override_settings(SUMMARY_TRIGGER_SEGMENT_COUNT=2)` and patched `core.tasks.update_meeting_summary.apply_async`.
   - Acceptance: Summary/job queued once on threshold; snapshot has `summary`, `decisions`, `action_items`, `jobs`, `events` containing `meeting.summary.queued`, `decision.created`, `action_item.created`.

4. **Test successful summary update emits ready summary with context refs**: Run `request_summary_update()` then `update_meeting_summary()` with patched `OllamaProvider` and patched `core.summaries.retrieve_context`; verify summary output reflects parsed JSON, context refs, job success, provider OK, and event payload serializer.
   - File: `apps/api/core/tests/test_intelligence_workflows.py`
   - Changes: Add `test_summary_update_success_persists_ready_payload_and_event`.
   - Acceptance: `MeetingSummary.status == ready`, `JobRun.status == succeeded`, `ProviderHealth(provider="ollama").status == ok`, `meeting.summary.updated` payload contains `summary.summary_text`, `context_refs`, `meeting_id`, `job_id`.

5. **Test command-to-summary workflow end-to-end at service/task layer**: Request command via `/api/meetings/{id}/commands/` using idempotency key and `source=typed`; process command; confirm command completed, child manual summary queued/deduped, command job succeeded, events ordered/visible in snapshot and `/api/commands/`.
   - File: `apps/api/core/tests/test_intelligence_workflows.py`
   - Changes: Add `test_typed_summary_command_completes_and_queues_manual_summary_once`.
   - Acceptance: Duplicate POST returns same command; `process_meeting_command()` queues `update_meeting_summary.apply_async` once; command `source == typed`, `command_type == summary_refresh`, `status == completed`; snapshot command not shown as unsupported.

6. **Test command child workflows for research and artifact remain visible**: Create research and artifact commands, process both with patched child task enqueues, then assert jobs/artifact rows, command results, outbox events, snapshot `commands/jobs/artifacts`.
   - File: `apps/api/core/tests/test_intelligence_workflows.py`
   - Changes: Add `test_research_and_artifact_commands_create_visible_child_work`.
   - Acceptance: Research command result has child `job_id/query`; artifact command result has `artifact_id/kind/job_id`; snapshot includes both commands, research job, artifact, and events `meeting.command.completed`, `artifact.queued`.

7. **Test unsupported/failed command honesty in snapshot**: Process unsupported command twice and one forced failing command; confirm unsupported is idempotent and failed command carries `error_message` without replacing queued/completed statuses with misleading labels.
   - File: `apps/api/core/tests/test_intelligence_workflows.py`
   - Changes: Add `test_unsupported_and_failed_commands_are_honest_and_idempotent`.
   - Acceptance: Only one `meeting.command.unsupported` event for replay; failed event payload includes `status=failed`, `error`, serialized command; snapshot contains `unsupported` and `failed` commands with result/error fields.

8. **Extend dashboard snapshot test with all Phase 14 entities together**: Add one compact API-level test proving meeting snapshot returns transcript, decisions, action items, summary, commands, jobs, artifacts, and events in one response for active workspace only.
   - File: `apps/api/core/tests/test_meeting_dashboard.py`
   - Changes: Add `test_phase14_intelligence_snapshot_includes_all_workflow_entities` or keep inside new test file if duplication feels heavy.
   - Acceptance: Snapshot JSON keys populated; other workspace entries absent; `events` includes payload-based aggregates beyond direct `meeting` aggregate.

9. **Extend frontend reducer smoke for command status updates and stale events**: Add checks that `meeting.command.running`, `meeting.command.failed`, and `meeting.command.unsupported` upsert existing command by id and do not duplicate commands after reconnect snapshot.
   - File: `apps/web/src/phase12-smoke.test.ts`
   - Changes: Add event fixtures for same command id moving queued -> running -> failed/unsupported; add snapshot reconnect duplicate check for commands.
   - Acceptance: `cd apps/web && npm run test:phase12` passes and catches duplicate/stale command reducer regressions.

10. **Add minimal regression for command router classification edge cases**: Test deterministic router without DB for summary/research/artifact/unsupported and artifact kind mapping.
    - File: `apps/api/core/tests/test_intelligence_workflows.py` or new `apps/api/core/tests/test_command_router.py`
    - Changes: Add assertions around `classify_command()` inputs: `recap`, `look up`, `find CPU`, `mermaid diagram`, `slides`, empty string.
    - Acceptance: `python manage.py test core.tests.test_intelligence_workflows core.tests.test_command_workflow -v 2 --noinput` passes; no provider/Celery dependency.

11. **Run focused local validation**: Execute backend and frontend focused test commands after implementation.
    - File: N/A
    - Changes: No code; commands only.
    - Acceptance: `cd apps/api && python manage.py test core.tests.test_intelligence_workflows core.tests.test_summary_workflow core.tests.test_command_workflow core.tests.test_meeting_intelligence_structures core.tests.test_meeting_dashboard -v 1 --noinput` passes; `cd apps/web && npm run test:phase12` passes.

## Files to Modify
- `apps/api/core/tests/test_intelligence_workflows.py` - new focused integration-style Phase 14 backend workflow tests.
- `apps/api/core/tests/test_meeting_dashboard.py` - optional extension for combined snapshot coverage if not placed in new file.
- `apps/web/src/phase12-smoke.test.ts` - reducer smoke additions for command live events/reconnect dedupe.

## New Files
- `apps/api/core/tests/test_intelligence_workflows.py` - consolidated Phase 14 intelligence workflow test suite.

## Dependencies
- Tasks 2-7 depend on Task 1 fixture.
- Task 3 depends on existing `create_transcript_segment()` summary threshold behavior.
- Task 4 depends on existing `update_meeting_summary()` and patched `OllamaProvider`/`retrieve_context`.
- Tasks 5-7 depend on existing `request_meeting_command()` and `process_meeting_command()` behavior.
- Task 9 depends on current frontend API types and reducer event handling.
- Task 11 depends on all test additions.

## Risks
- `D:/Khanect Command/context.md` missing during planning; plan uses `.planning/*`, Phase 14 handoffs, and current code.
- Many current helpers enqueue Celery on transaction commit; tests must patch `apply_async`/`delay` and use `captureOnCommitCallbacks(execute=True)` where endpoint/service code needs enqueue verification.
- Existing summary tests already cover many units; avoid duplicating too much. New file should emphasize multi-entity workflow integration and snapshot/event payloads.
- `MeetingViewSet.snapshot()` event query uses payload `meeting_id`; tests should catch event omissions from non-meeting aggregates.
- `process_meeting_command()` marks unsupported as successful `JobRun`; tests should assert current intended honesty, not expect failure.
- Frontend smoke file is custom TypeScript test, not Vitest/Jest style; keep plain `assert()` flow and avoid framework APIs.
