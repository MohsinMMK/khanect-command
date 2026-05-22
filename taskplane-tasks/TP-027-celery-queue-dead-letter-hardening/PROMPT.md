# Task: TP-027 - Celery Queue and Dead-Letter Hardening

**Status:** Ready  
**Priority:** High  
**Size:** M  
**Review Level:** 2 (Plan + Code)

## Complexity Assessment

- Blast radius: 2 — touches Celery config, tasks, jobs, tests, operations docs
- Pattern novelty: 1 — extends existing JobRun/dead-letter pattern
- Security: 0 — no auth/encryption changes expected
- Reversibility: 1 — config/job behavior changes require careful rollback
- Total: 4 → Review Level 2

## Canonical Task Folder

`taskplane-tasks/TP-027-celery-queue-dead-letter-hardening/`

## Mission

Make async work predictable under CPU-only constraints. Celery queues must separate STT, LLM, research, artifacts, outbox, and maintenance work; `JobRun` transitions must make retries/dead-letter states visible and testable.

## Dependencies

- **Task:** TP-026 (provider health/circuit behavior should land before final queue/dead-letter policy)

## Context to Read First

- `AGENTS.md`
- `docs/product/PRD.md`
- `docs/architecture/reliability-hardening-plan.md`
- `docs/architecture/dependency-audit-may-2026.md`
- `docs/operations/backend-regression-suite.md`
- `docs/operations/provider-operating-limits.md`

## Environment

Target deploy is CPU-only Hostinger VPS. Worker concurrency must stay conservative. Heavy AI work async through Celery.

## File Scope

Expected files:
- `apps/api/config/celery.py`
- `apps/api/config/settings.py`
- `apps/api/core/tasks.py`
- `apps/api/core/jobs.py`
- `apps/api/core/outbox.py`
- `apps/api/core/models.py`
- `apps/api/core/migrations/` (only if needed)
- `apps/api/core/tests/test_celery_queue_dead_letter.py` (new)
- `infra/docker/compose.prod.yml` (only if queue/worker command docs require safe config change)
- `docs/operations/backend-regression-suite.md`
- `docs/operations/provider-operating-limits.md`
- `taskplane-tasks/TP-027-celery-queue-dead-letter-hardening/STATUS.md`

Do not change VPS state or production containers in this task.

## Steps

### Step 0: Preflight

- [ ] Confirm working tree status at task start
- [ ] Inspect Celery app config, task definitions, JobRun helpers, outbox dispatcher, Docker/compose worker command, and existing job/provider tests
- [ ] Map each existing async task to target queue: default, stt, llm, research, artifacts, outbox, maintenance

**Artifacts:**
- Update `STATUS.md` with task-to-queue matrix and current retry/dead-letter behavior

### Step 1: Design queue/dead-letter policy

**Plan-review checkpoint**

- [ ] Define queue names and routing rules matching reliability plan
- [ ] Define retry/backoff/dead-letter behavior for each async job category
- [ ] Define worker concurrency/resource guidance for CPU MVP without mutating VPS
- [ ] Decide whether schema/config changes are required

**Artifacts:**
- Update `STATUS.md` with policy and config plan

### Step 2: Implement Celery queue routing

- [ ] Configure Celery routes/queues for stt, llm, research, artifacts, outbox, maintenance, and default tasks
- [ ] Annotate task decorators or settings so current tasks route to correct queues
- [ ] Keep default behavior safe for local development and tests

**Artifacts:**
- Config/source changes

### Step 3: Harden JobRun retry/dead-letter transitions

- [ ] Ensure `JobRun` attempts/max attempts/status transitions are atomic and observable
- [ ] Ensure failed async tasks mark `failed` vs `dead_lettered` consistently
- [ ] Ensure outbox dispatch jobs use retry/dead-letter policy without losing events

**Artifacts:**
- Source changes plus tests

### Step 4: Add queue/dead-letter tests

- [ ] Create `apps/api/core/tests/test_celery_queue_dead_letter.py`
- [ ] Cover Celery route resolution for representative tasks
- [ ] Cover JobRun transitions through retry exhaustion to dead-letter
- [ ] Cover outbox task failure preserving replayable event state

**Artifacts:**
- New test file with concrete scenarios

### Step 5: Verification

- [ ] Run targeted queue/dead-letter tests
- [ ] Run `cd apps/api && python manage.py check`
- [ ] Run full configured quality gates when feasible: `cd apps/web && npm run test`, `cd apps/web && npm run build`, `cd apps/api && python manage.py check`
- [ ] Run `git diff --check`

**Artifacts:**
- Record exact commands and results in `STATUS.md`

### Step 6: Delivery

- [ ] Update operations docs with queue names, worker guidance, and dead-letter handling
- [ ] Record any tasks still on default queue as discoveries/follow-ups
- [ ] Create `.DONE` only after completion criteria pass

## Completion Criteria

- Celery routes separate stt, llm, research, artifacts, outbox, maintenance, and default work.
- JobRun retry/dead-letter behavior is deterministic and tested.
- Outbox events remain durable when async dispatch fails.
- CPU MVP worker guidance remains conservative and documented.
- New tests cover queue routing and dead-letter transitions.
- `python manage.py check` passes.

## Git Commit Convention

Use focused commits such as:
- `feat(TP-027): route celery reliability queues`
- `feat(TP-027): harden job dead-letter transitions`
- `test(TP-027): cover celery queue dead-letter behavior`
- `docs(TP-027): document async queue policy`
- `chore(TP-027): task complete`

## Do NOT

- Do not mutate VPS containers or run deployment commands.
- Do not increase production worker concurrency beyond CPU/RAM budget.
- Do not make STT/LLM synchronous in request path.
- Do not delete failed job/outbox records automatically.
- Do not add paid/cloud dependencies.

## Documentation

Must update if affected:
- `docs/architecture/reliability-hardening-plan.md`
- `docs/operations/backend-regression-suite.md`
- `docs/operations/provider-operating-limits.md`
- `taskplane-tasks/CONTEXT.md`

Check if affected:
- `docs/operations/deployment-runbook.md`
- `docs/operations/beta-operations-readiness.md`

## Amendments (Added During Execution)

_Reviewers or workers may append clarifications below this line. Do not edit the immutable task contract above._
