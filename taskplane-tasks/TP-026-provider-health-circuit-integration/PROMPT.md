# Task: TP-026 - Provider Health Circuit Integration

**Status:** Ready  
**Priority:** High  
**Size:** M  
**Review Level:** 2 (Plan + Code)

## Complexity Assessment

- Blast radius: 2 — touches provider wrappers, jobs, health/status API, tests
- Pattern novelty: 1 — extends existing provider health helper pattern
- Security: 0 — no credential/encryption changes expected
- Reversibility: 1 — may require endpoint/test behavior changes
- Total: 4 → Review Level 2

## Canonical Task Folder

`taskplane-tasks/TP-026-provider-health-circuit-integration/`

## Mission

Wire provider health/circuit breakers into real provider call paths. STT, LLM, search, embedding, and artifact providers must stop hammering known-bad local services, mark degraded/down honestly, and surface safe status without leaking secrets.

## Dependencies

- **Task:** TP-025 (idempotent job/write behavior should land first for safer retries)

## Context to Read First

- `AGENTS.md`
- `docs/product/PRD.md`
- `docs/architecture/reliability-hardening-plan.md`
- `docs/operations/provider-failure-recovery.md`
- `docs/operations/provider-operating-limits.md`
- `docs/operations/provider-runtime-mode.md`

## Environment

CPU-only Hostinger VPS target. Local/free-first providers preferred. Do not promise GPU/paid API latency.

## File Scope

Expected files:
- `apps/api/core/provider_health.py`
- `apps/api/core/providers.py`
- `apps/api/core/llm.py`
- `apps/api/core/search.py`
- `apps/api/core/knowledge.py`
- `apps/api/core/artifacts.py`
- `apps/api/core/tasks.py`
- `apps/api/core/status.py`
- `apps/api/core/views.py`
- `apps/api/core/tests/test_provider_circuit_integration.py` (new)
- `docs/operations/provider-failure-recovery.md` (update if behavior changes)
- `taskplane-tasks/TP-026-provider-health-circuit-integration/STATUS.md`

Do not print or persist provider secrets.

## Steps

### Step 0: Preflight

- [ ] Confirm working tree status at task start
- [ ] Inspect existing `ProviderHealth`, `provider_health.py`, provider modules, status endpoints, and provider tests
- [ ] Map provider call paths and identify which already call circuit helpers

**Artifacts:**
- Update `STATUS.md` with provider call-path matrix

### Step 1: Design circuit integration contract

**Plan-review checkpoint**

- [ ] Define provider names/types used consistently across STT, LLM, search, embedding, artifact paths
- [ ] Define failure thresholds/cooldown/defaults aligned with CPU MVP limits
- [ ] Define status response fields safe for public/internal API use
- [ ] Define behavior when circuit is open: skip call, return degraded result/job failure, and log structured event

**Artifacts:**
- Update `STATUS.md` with contract and thresholds

### Step 2: Integrate circuit checks into providers

- [ ] Call `ensure_provider_available` before expensive/provider-dependent operations
- [ ] Record provider success/failure around STT, LLM, search, embedding, and artifact paths that exist in repo
- [ ] Ensure failures update `ProviderHealth` without leaking secrets or stack traces to users

**Artifacts:**
- Source changes across provider modules/jobs

### Step 3: Surface honest provider status

- [ ] Update status/health serializers or views to expose degraded/down/circuit-open state safely
- [ ] Ensure public health remains suitable for uptime checks while detailed status stays protected or sanitized
- [ ] Add docs for interpreting provider degraded/down state

**Artifacts:**
- Source/docs changes

### Step 4: Add integration tests

- [ ] Create `apps/api/core/tests/test_provider_circuit_integration.py`
- [ ] Cover success resets failure count/circuit
- [ ] Cover repeated failures opening circuit
- [ ] Cover open circuit short-circuiting provider calls
- [ ] Cover status endpoint/serializer output without secrets

**Artifacts:**
- New test file with concrete scenarios

### Step 5: Verification

- [ ] Run targeted provider circuit tests
- [ ] Run `cd apps/api && python manage.py check`
- [ ] Run full configured quality gates when feasible: `cd apps/web && npm run test`, `cd apps/web && npm run build`, `cd apps/api && python manage.py check`
- [ ] Run `git diff --check`

**Artifacts:**
- Record exact commands and results in `STATUS.md`

### Step 6: Delivery

- [ ] Update operations docs if behavior changed
- [ ] Record provider paths not yet covered as follow-up discoveries
- [ ] Create `.DONE` only after completion criteria pass

## Completion Criteria

- Provider circuit helpers wrap real provider call paths.
- Repeated provider failures open circuit and avoid repeated hammering.
- Successful provider calls reset health state.
- Status output reflects provider health safely.
- New tests cover circuit open/closed/status behavior.
- `python manage.py check` passes.

## Git Commit Convention

Use focused commits such as:
- `feat(TP-026): integrate provider circuit checks`
- `test(TP-026): cover provider circuit behavior`
- `docs(TP-026): document provider failure recovery`
- `chore(TP-026): task complete`

## Do NOT

- Do not log API keys, request payload secrets, or credentials.
- Do not add GPU-only assumptions.
- Do not block basic app health because optional AI provider is degraded.
- Do not convert async heavy jobs into sync request work.
- Do not add paid/cloud dependencies.

## Documentation

Must update if affected:
- `docs/operations/provider-failure-recovery.md`
- `docs/operations/provider-operating-limits.md`
- `docs/architecture/reliability-hardening-plan.md`
- `taskplane-tasks/CONTEXT.md`

Check if affected:
- `docs/operations/beta-operations-readiness.md`
- `docs/operations/provider-runtime-mode.md`

## Amendments (Added During Execution)

_Reviewers or workers may append clarifications below this line. Do not edit the immutable task contract above._
