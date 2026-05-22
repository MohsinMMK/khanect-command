# Task: TP-024 - Outbox Replay and WebSocket Resync

**Status:** Ready  
**Priority:** High  
**Size:** M  
**Review Level:** 2 (Plan + Code)

## Complexity Assessment

- Blast radius: 2 — touches API models/outbox/WebSocket/REST tests
- Pattern novelty: 1 — hardens existing outbox pattern
- Security: 0 — no auth/encryption changes expected
- Reversibility: 1 — may require migration/index changes
- Total: 4 → Review Level 2

## Canonical Task Folder

`taskplane-tasks/TP-024-outbox-replay-resync/`

## Mission

Make realtime delivery honest and replayable. WebSocket remains notification layer; database remains source of truth. Outbox dispatch must persist failure state, replay pending/failed events safely, and reconnecting clients must have a deterministic resync path.

## Dependencies

- **None**

## Context to Read First

- `AGENTS.md`
- `docs/product/PRD.md`
- `docs/architecture/reliability-hardening-plan.md`
- `docs/operations/outbox-dispatcher.md` (if present/relevant)
- `docs/operations/provider-failure-recovery.md` (if relevant)

## Environment

Local repo. CPU-only MVP constraints apply. Do not assume external paid services.

## File Scope

Expected files:
- `apps/api/core/models.py`
- `apps/api/core/migrations/`
- `apps/api/core/outbox.py`
- `apps/api/core/consumers.py`
- `apps/api/core/views.py`
- `apps/api/core/serializers.py`
- `apps/api/core/urls.py`
- `apps/api/core/tests/test_outbox_replay_resync.py` (new)
- `docs/operations/outbox-dispatcher.md` (update if behavior changes)
- `taskplane-tasks/TP-024-outbox-replay-resync/STATUS.md`

Do not modify frontend canvas code.

## Steps

### Step 0: Preflight

- [ ] Confirm working tree status at task start
- [ ] Inspect current `OutboxEvent`, `outbox.py`, `MeetingConsumer`, REST snapshot/status endpoints, and existing outbox tests
- [ ] Identify exact current gaps for replay, failed dispatch persistence, and reconnect resync

**Artifacts:**
- Update `STATUS.md` with findings

### Step 1: Design replay contract

**Plan-review checkpoint**

- [ ] Define event states, retry fields, and max-attempt/dead-letter behavior for outbox dispatch
- [ ] Define reconnect API contract: client can provide last seen event id/timestamp and receive missing event metadata or snapshot guidance
- [ ] Decide whether existing schema suffices or migration/index is required; document choice

**Artifacts:**
- Update `STATUS.md` with contract and schema decision

### Step 2: Implement durable outbox replay

- [ ] Harden `apps/api/core/outbox.py` so dispatch success/failure updates are atomic, retryable, and observable
- [ ] Add or update model fields/indexes needed for pending/failed/dead-letter replay
- [ ] Add test coverage for success, transient failure retry, max-attempt/dead-letter, and idempotent serialization

**Artifacts:**
- Source changes plus new/updated tests

### Step 3: Implement reconnect resync path

- [ ] Update `MeetingConsumer` and/or REST views so reconnecting clients can resync from database snapshot and replayable events
- [ ] Ensure events are applied idempotently by stable event ID
- [ ] Add tests for reconnect after missed events and fallback to snapshot when replay window cannot satisfy request

**Artifacts:**
- Source changes plus new/updated tests

### Step 4: Verification

- [ ] Run targeted API tests for outbox/WebSocket/resync behavior
- [ ] Run `cd apps/api && python manage.py check`
- [ ] Run full configured quality gates when feasible: `cd apps/web && npm run test`, `cd apps/web && npm run build`, `cd apps/api && python manage.py check`
- [ ] Run `git diff --check`

**Artifacts:**
- Record exact commands and results in `STATUS.md`

### Step 5: Delivery

- [ ] Update relevant docs if behavior changed
- [ ] Record any follow-up gaps in `STATUS.md` Discoveries/Blockers
- [ ] Create `.DONE` only after completion criteria pass

## Completion Criteria

- Outbox dispatch state persists success/failure accurately.
- Failed dispatch can retry without duplicate client-visible event identity.
- Dead-letter state exists or existing equivalent is documented and tested.
- Reconnect resync path works through REST snapshot/replay semantics.
- New tests cover replay/resync behavior.
- `python manage.py check` passes.

## Git Commit Convention

Use focused commits such as:
- `feat(TP-024): harden outbox replay state`
- `feat(TP-024): add websocket resync contract`
- `test(TP-024): cover outbox replay reconnect flow`
- `chore(TP-024): task complete`

## Do NOT

- Do not make WebSocket source of truth.
- Do not drop or overwrite outbox events silently.
- Do not add paid/cloud dependencies.
- Do not expose secrets in logs or docs.
- Do not change frontend canvas behavior unless required for API contract tests.

## Documentation

Must update if affected:
- `docs/architecture/reliability-hardening-plan.md`
- `docs/operations/outbox-dispatcher.md`
- `taskplane-tasks/CONTEXT.md`

Check if affected:
- `docs/operations/backend-regression-suite.md`
- `docs/operations/beta-operations-readiness.md`

## Amendments (Added During Execution)

_Reviewers or workers may append clarifications below this line. Do not edit the immutable task contract above._
