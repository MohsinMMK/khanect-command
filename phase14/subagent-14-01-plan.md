# Implementation Plan

## Goal
Add workspace-scoped durable `MeetingDecision` and `ActionItem` records, REST serializers/viewsets, snapshot inclusion, and outbox events without AI extraction.

## Validation Contract
- `MeetingDecision` and `ActionItem` rows always carry `workspace_id` and `meeting_id`; related meeting must belong to active workspace owner.
- Creates use one writer path: API viewset -> service function -> DB row + outbox event in one `transaction.atomic()` block.
- No provider/LLM extraction task in 14-01. `source` can be `manual`, `seed`, or future `ai`, but no worker writes these records yet.
- REST snapshot `GET /api/meetings/{id}/snapshot/` includes `decisions` and `action_items` arrays; WebSocket reconnect can resync from snapshot.
- Outbox rows created: `decision.created` and `action_item.created`; payload contains `meeting_id` plus serialized record.
- Cross-workspace reads/writes return 404/403 consistent with existing tests.
- Mutating create requests support existing `Idempotency-Key` middleware replay.
- Frontend build remains honest: new fields renderable from snapshot/reducer, no fake AI extraction status.

## Tasks
1. **Add durable models**
   - File: `apps/api/core/models.py`
   - Changes: add `MeetingDecision` and `ActionItem` below `GeneratedArtifact`.
     - `MeetingDecision`: UUID `id`, `workspace` FK, `meeting` FK `related_name="decisions"`, optional `transcript_segment` FK `SET_NULL`, `source` char default `manual`, `status` choices `active/superseded/retracted`, `text`, `rationale` blank, `decided_by` blank, `confidence` nullable float, `metadata` JSON default dict, `created_by` nullable FK user `SET_NULL`, `revision` default 1.
     - `ActionItem`: UUID `id`, `workspace` FK, `meeting` FK `related_name="action_items"`, optional `transcript_segment` FK, `source` char default `manual`, `status` choices `open/in_progress/blocked/done/canceled`, `title`, `description` blank, `owner_name` blank, optional `owner_user` FK user `SET_NULL`, optional `due_date`, `priority` choices `low/normal/high` default `normal`, `confidence` nullable float, `metadata` JSON, `created_by` nullable FK user, `revision` default 1.
     - Add indexes on `(workspace, meeting, created_at)` for decisions and `(workspace, meeting, status, due_date)` for actions.
   - Acceptance: `python -m py_compile apps/api/core/models.py` passes.

2. **Create migration**
   - File: `apps/api/core/migrations/0003_decisions_actions.py`
   - Changes: Django migration creating both models, constraints/indexes, dependencies on `0002_idempotency_scope` and swappable user model.
   - Acceptance: `cd apps/api && python manage.py makemigrations --check --dry-run` shows no missing model changes after migration exists.

3. **Add serializers**
   - File: `apps/api/core/serializers.py`
   - Changes: import new models; add `MeetingDecisionSerializer` and `ActionItemSerializer`.
     - Read-only: `id`, `workspace`, `created_by`, `revision`, `created_at`, `updated_at`.
     - Keep `meeting` writable for create, matching current `GeneratedArtifact` and `TranscriptSegment` pattern.
   - Acceptance: serializers expose all validation-contract fields and do not allow client-supplied `workspace`/`created_by` to persist.

4. **Add service writer functions**
   - File: `apps/api/core/services.py`
   - Changes: import new models/serializers only if avoiding circular import; add `serialize_decision_payload`, `serialize_action_item_payload`, `create_meeting_decision`, `create_action_item`.
     - Wrap create + `emit_event` in `@transaction.atomic`.
     - Emit `decision.created` with aggregate `decision`, aggregate_id decision id, payload `{meeting_id, decision}`.
     - Emit `action_item.created` with aggregate `action_item`, aggregate_id action id, payload `{meeting_id, action_item}`.
   - Acceptance: one service call creates domain row and one `OutboxEvent` row; event publish remains after commit via existing helper.

5. **Add REST viewsets**
   - File: `apps/api/core/views.py`
   - Changes: import new models/serializers/services; add `MeetingDecisionViewSet` and `ActionItemViewSet` extending `WorkspaceScopedViewSet`.
     - Querysets filter by owner via base class; support `?meeting=<uuid>` filter.
     - `perform_create`: require active workspace; verify `meeting.workspace_id == workspace.id` and meeting owner; reject ended meeting? Clarify product. Smallest safe default: allow capture after end because decisions/actions often logged during wrap-up/post-meeting; still workspace-scoped.
     - Verify optional `transcript_segment` belongs to same workspace+meeting.
     - Save via service function with `created_by=request.user`.
     - Optional PATCH for status edits can be deferred; if included, emit `.updated` events. Smallest 14-01: GET/POST only.
   - Acceptance: manual POST can create records; other workspace meeting returns 403/404; list filters by meeting.

6. **Register routes**
   - File: `apps/api/core/urls.py`
   - Changes: import and register `decisions` and `action-items` routers.
   - Acceptance: `/api/decisions/` and `/api/action-items/` appear in router; authenticated users can list own workspace records.

7. **Extend meeting snapshot**
   - File: `apps/api/core/views.py`
   - Changes: in `MeetingViewSet.snapshot`, query latest 100 decisions and 200 action items for meeting; include serialized `decisions` and `action_items` in response; include related event aggregates in event query via decision/action IDs or existing `payload__meeting_id`.
   - Acceptance: snapshot JSON includes `decisions` and `action_items`, empty arrays when none.

8. **Update frontend API types**
   - File: `apps/web/src/api.ts`
   - Changes: add `MeetingDecision` and `ActionItem` types; add `decisions` and `action_items` to `MeetingSnapshot`; optionally add API helpers `createDecision`, `createActionItem`, `listDecisions`, `listActionItems` for future UI/tests.
   - Acceptance: `npm run build` type-checks after backend contract update.

9. **Update frontend reducer only, no new UI promises**
   - File: `apps/web/src/meetingReducer.ts`
   - Changes: add `decisions` and `actionItems` to state; hydrate from snapshot; dedupe/sort by created_at; parse `decision.created` and `action_item.created` event payloads. Do not add fake extraction status.
   - Acceptance: reconnect snapshot can restore decisions/actions; duplicate events do not duplicate records.

10. **Add backend tests**
   - File: `apps/api/core/tests/test_meeting_intelligence_structures.py`
   - Changes: add tests for:
     - manual decision create creates row + `decision.created` event + snapshot inclusion;
     - manual action item create with owner/due/status placeholders creates row + `action_item.created` event + snapshot inclusion;
     - cross-workspace meeting writes rejected;
     - optional transcript_segment from wrong meeting rejected;
     - idempotency replay does not duplicate rows for same key/body.
   - Acceptance: `cd apps/api && python manage.py test core.tests.test_meeting_intelligence_structures -v 1 --noinput` passes.

11. **Add frontend reducer/type tests if existing harness supports**
   - File: `apps/web/src/phase12-smoke.test.ts` or new `apps/web/src/phase14-reducer.test.ts`
   - Changes: assert snapshot loads decisions/action_items and event reducer dedupes `decision.created`/`action_item.created`.
   - Acceptance: `cd apps/web && npm run test:phase12` still passes, or add `test:phase14` script only if project pattern supports it.

12. **Run focused validation**
   - Files: repo-level validation only
   - Changes: none.
   - Acceptance commands:
     - `python -m py_compile apps/api/core/models.py apps/api/core/serializers.py apps/api/core/services.py apps/api/core/views.py apps/api/core/urls.py`
     - `cd apps/api && python manage.py makemigrations --check --dry-run`
     - `cd apps/api && python manage.py test core.tests.test_meeting_intelligence_structures core.tests.test_meeting_dashboard core.tests.test_auth_workspace -v 1 --noinput`
     - `cd apps/web && npm run build`
     - existing release gate if DB/containers available: `python scripts/release-gate-smoke.py --compose-file infra/docker/compose.local.yml`

## Files to Modify
- `apps/api/core/models.py` - add `MeetingDecision` and `ActionItem` domain models.
- `apps/api/core/serializers.py` - add serializers for new models.
- `apps/api/core/services.py` - add atomic writer helpers and outbox event payloads.
- `apps/api/core/views.py` - add viewsets and snapshot fields.
- `apps/api/core/urls.py` - register new REST routes.
- `apps/web/src/api.ts` - add types and snapshot contract.
- `apps/web/src/meetingReducer.ts` - add snapshot/event reducer support.
- `apps/api/core/tests/test_meeting_intelligence_structures.py` - backend contract tests.
- `apps/web/src/phase12-smoke.test.ts` or `apps/web/src/phase14-reducer.test.ts` - reducer contract test if feasible.

## New Files
- `apps/api/core/migrations/0003_decisions_actions.py` - database migration for durable structures.
- `apps/api/core/tests/test_meeting_intelligence_structures.py` - focused backend validation for 14-01.
- `apps/web/src/phase14-reducer.test.ts` - optional focused frontend reducer test if test script updated safely.

## Dependencies
- Task 2 depends on Task 1.
- Tasks 3-7 depend on Task 1.
- Task 6 depends on Task 5.
- Task 8 depends on Task 7 contract.
- Task 9 depends on Task 8.
- Task 10 depends on Tasks 1-7.
- Task 11 depends on Tasks 8-9.
- Task 12 depends on all implementation tasks.

## Risks
- `context.md` requested by task was not present at `D:\Khanect Command\context.md`; plan based on repo docs/code.
- Need product decision: allow creating decisions/actions after meeting ended. Plan defaults yes for honest post-meeting cleanup; existing transcript/audio writes remain blocked.
- Date parsing for `due_date` should use DRF `DateField`; frontend must send `YYYY-MM-DD` only.
- Raw path/security rule: do not expose `AudioChunk.storage_path`; unrelated, but snapshot changes must not accidentally include audio chunks.
- Outbox dispatcher remains best-effort Channels bridge; 14-01 must not claim durable delivery beyond existing `OutboxEvent` row + REST snapshot resync.
- If PATCH/update included, must add `.updated` events and tests; smallest 14-01 should defer updates unless required.
