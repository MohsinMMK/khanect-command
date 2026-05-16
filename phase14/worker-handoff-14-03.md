# Phase 14 14-03 Worker Handoff

## Implemented

- Added `MeetingCommand` durable command records with workspace/meeting scope, optional transcript segment, source, command type, status, result, result text, error, metadata.
- Added migrations:
  - `apps/api/core/migrations/0005_meetingcommand.py`
  - `apps/api/core/migrations/0006_meetingcommand_source_and_more.py`
- Added deterministic command classifier in `apps/api/core/commands.py`:
  - `summary_refresh`
  - `research_search`
  - `artifact_request`
  - honest `unsupported`
- Added `request_meeting_command()` service:
  - creates `MeetingCommand` + `JobRun(job_type='command.process')`
  - emits `meeting.command.queued`
  - enqueues `core.process_meeting_command` on `llm` after commit
- Added `process_meeting_command` Celery task:
  - validates job/command match
  - uses row lock for initial state transition
  - avoids terminal duplicate processing unless job needs repair
  - routes summary/research/artifact commands to existing child job services
  - emits `meeting.command.running`, `meeting.command.completed`, `meeting.command.unsupported`, `meeting.command.failed`
- Added command endpoint:
  - `POST /api/meetings/{id}/commands/`
- Added read-only command list endpoint:
  - `/api/commands/?meeting=<id>`
- Added latest commands to meeting snapshot.
- Added frontend `MeetingCommand` type and reducer snapshot/live event support.
- Hardened idempotency middleware: duplicate in-flight idempotency key now returns 409 instead of running second mutation.
- Added command task time-limit settings/annotations.
- Added focused backend tests in `apps/api/core/tests/test_command_workflow.py`.
- Extended frontend reducer smoke for command snapshot/live events.

## Validation

Local:
- `python -m py_compile apps/api/core/middleware.py apps/api/core/models.py apps/api/core/serializers.py apps/api/core/services.py apps/api/core/tasks.py apps/api/core/views.py apps/api/core/commands.py apps/api/config/settings.py apps/api/core/tests/test_command_workflow.py apps/api/core/migrations/0005_meetingcommand.py apps/api/core/migrations/0006_meetingcommand_source_and_more.py` -> OK
- `cd apps/web && npm run test:phase12` -> OK
- `cd apps/web && npm run build` -> OK

VPS after explicit approval:
- Synced code to `/opt/khanect/infra/meeting-ai`.
- Backup created: `/opt/khanect/backups/meeting-ai-before-phase14-03-20260516-150428.tgz`.
- Rebuilt/recreated `api`, `worker`, `web`; ports remain localhost-bound.
- Applied migrations `0005_meetingcommand` and `0006_meetingcommand_source_and_more`.
- Initial VPS validation found PostgreSQL `FOR UPDATE` outer-join issue; fixed by removing nullable `job` join from locked command query.
- Follow-up reviewer found terminal repair issue; fixed command task so terminal command + incomplete job can repair on retry and failure persists outside rolled-back transaction.
- Final VPS validation:
  - `docker compose -f infra/docker/compose.prod.yml exec -T api python manage.py test core.tests.test_command_workflow core.tests.test_summary_workflow core.tests.test_provider_foundation core.tests.test_meeting_dashboard -v 1 --noinput` -> OK, 26 tests
  - `docker compose -f infra/docker/compose.prod.yml exec -T web npm run test:phase12` -> OK
  - `python3 scripts/release-gate-smoke.py --compose-file infra/docker/compose.prod.yml` -> OK
  - Services healthy/private: API healthy on `127.0.0.1:8000`, web on `127.0.0.1:5173`, db/redis healthy, worker running.

## Subagents

- Used planner + context-builder for 14-03 plan/context.
- Used reviewer fanout before VPS deploy; applied blockers:
  - command task duplicate/retry guard
  - idempotency in-flight 409
  - command task time limits
  - optional transcript segment scoping
  - commands list and event payload tests
- Used final reviewer after VPS; only remaining issue was tracked evidence/planning state, fixed by this handoff and planning updates.

## Recommended Next Step

Proceed to `14-04`: frontend command UX.
