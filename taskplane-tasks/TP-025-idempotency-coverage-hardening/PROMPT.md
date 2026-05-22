# Task: TP-025 - Idempotency Coverage Hardening

**Status:** Ready  
**Priority:** High  
**Size:** M  
**Review Level:** 2 (Plan + Code)

## Complexity Assessment

- Blast radius: 2 — touches API writes across commands/audio/artifacts/jobs
- Pattern novelty: 1 — extends existing idempotency model/scope pattern
- Security: 1 — affects duplicate write protections for user data
- Reversibility: 1 — may require migration/index changes
- Total: 5 → Review Level 2

## Canonical Task Folder

`taskplane-tasks/TP-025-idempotency-coverage-hardening/`

## Mission

Make core write paths idempotent by default. Client retries for commands, audio chunks, transcript chunks, artifact jobs, and job creation must not duplicate data or trigger repeated heavy work.

## Dependencies

- **Task:** TP-024 (outbox/resync hardening should land first to reduce event duplication risk)

## Context to Read First

- `AGENTS.md`
- `docs/product/PRD.md`
- `docs/architecture/reliability-hardening-plan.md`
- `docs/operations/backend-regression-suite.md` (if present/relevant)

## Environment

Local repo. CPU-only MVP constraints apply. Heavy AI work must remain async.

## File Scope

Expected files:
- `apps/api/core/models.py`
- `apps/api/core/migrations/`
- `apps/api/core/views.py`
- `apps/api/core/serializers.py`
- `apps/api/core/services.py`
- `apps/api/core/commands.py`
- `apps/api/core/tasks.py`
- `apps/api/core/tests/test_idempotency_coverage.py` (new)
- `docs/architecture/reliability-hardening-plan.md` (update if contract changes)
- `taskplane-tasks/TP-025-idempotency-coverage-hardening/STATUS.md`

Do not modify unrelated frontend features.

## Steps

### Step 0: Preflight

- [ ] Confirm working tree status at task start
- [ ] Inspect existing `IdempotencyKey` model/migration, middleware/views, serializers, and tests
- [ ] Map current write endpoints/jobs to required idempotency coverage

**Artifacts:**
- Update `STATUS.md` with coverage map and missing paths

### Step 1: Design idempotency contract

**Plan-review checkpoint**

- [ ] Define idempotency key sources for commands, audio chunks, transcript chunks, artifact jobs, and job creation
- [ ] Define scope rules: workspace/user/meeting/object type as appropriate
- [ ] Define response semantics for first request, replayed request, conflict, and in-progress async job
- [ ] Decide schema/index changes and back-compat behavior

**Artifacts:**
- Update `STATUS.md` with contract and affected endpoints

### Step 2: Implement backend idempotency enforcement

- [ ] Enforce idempotency on required write paths without duplicating domain rows
- [ ] Ensure async job creation returns existing job/result for repeated keys
- [ ] Add transaction boundaries around key creation + domain write + outbox event where applicable

**Artifacts:**
- Source changes plus migrations if needed

### Step 3: Add coverage tests

- [ ] Create `apps/api/core/tests/test_idempotency_coverage.py`
- [ ] Cover duplicate command submission
- [ ] Cover duplicate audio/transcript chunk submission where implemented
- [ ] Cover duplicate artifact/job creation
- [ ] Cover idempotency conflict when same key used with incompatible payload/scope

**Artifacts:**
- New test file with concrete scenarios

### Step 4: Verification

- [ ] Run targeted idempotency tests
- [ ] Run `cd apps/api && python manage.py check`
- [ ] Run full configured quality gates when feasible: `cd apps/web && npm run test`, `cd apps/web && npm run build`, `cd apps/api && python manage.py check`
- [ ] Run `git diff --check`

**Artifacts:**
- Record exact commands and results in `STATUS.md`

### Step 5: Delivery

- [ ] Update docs if contract changed
- [ ] Record remaining non-idempotent write paths as follow-up discoveries
- [ ] Create `.DONE` only after completion criteria pass

## Completion Criteria

- Required MVP write paths accept/enforce idempotency keys or document safe existing equivalent.
- Duplicate retries do not create duplicate domain objects, jobs, or outbox events.
- Conflict semantics prevent same key from masking different payloads/scopes.
- New tests cover success/replay/conflict cases.
- `python manage.py check` passes.

## Git Commit Convention

Use focused commits such as:
- `feat(TP-025): enforce idempotency for core writes`
- `test(TP-025): cover duplicate retry behavior`
- `docs(TP-025): document idempotency contract`
- `chore(TP-025): task complete`

## Do NOT

- Do not store secrets or raw large payloads in idempotency records.
- Do not allow same key to succeed for incompatible payloads.
- Do not make heavy AI work synchronous.
- Do not add paid/cloud dependencies.
- Do not bypass auth/workspace isolation.

## Documentation

Must update if affected:
- `docs/architecture/reliability-hardening-plan.md`
- `docs/operations/backend-regression-suite.md`
- `taskplane-tasks/CONTEXT.md`

Check if affected:
- `docs/product/PRD.md`
- `docs/operations/beta-operations-readiness.md`

## Amendments (Added During Execution)

_Reviewers or workers may append clarifications below this line. Do not edit the immutable task contract above._
