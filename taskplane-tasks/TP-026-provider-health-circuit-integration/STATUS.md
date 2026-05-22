# TP-026: Provider Health Circuit Integration — Status

**Status:** 🟡 In Progress
**Iteration:** 1
**Current Step:** Step 1: Design circuit integration contract
**Review Level:** 2 (Plan + Code)  
**Owner:** Orchestrator worker  
**Last Updated:** 2026-05-22

## Step 0: Preflight

- [x] Confirm working tree status at task start
- [x] Inspect provider health helpers and provider call paths
- [x] Map provider paths already protected by circuit helpers

**Provider call-path matrix:**

| Provider | Path | Current protection |
|----------|------|--------------------|
| faster-whisper | `tasks.transcribe_audio_chunk` -> `FasterWhisperProvider.transcribe_chunk` | Has pre-call `assert_provider_available`; records success/failure in task. |
| ollama | `tasks.generate_with_ollama` -> `OllamaProvider.generate` | Has pre-call `assert_provider_available`; records success/failure in task. |
| ollama summary | `tasks.update_meeting_summary` when workspace uses Ollama | Has pre-call `assert_provider_available`; records success/failure in task. |
| openai workspace summary | `tasks.update_meeting_summary` when workspace uses OpenAI | Records success/failure as `openai:{workspace_id}`; missing pre-call circuit check. |
| searxng | `tasks.run_searxng_search` -> `SearxngProvider.search` | Has pre-call `assert_provider_available`; records success/failure in task. |
| agno | `tasks.process_agentic_workflow` simulation/agent path | Records success/failure as `agno`; missing pre-call circuit check. |
| embeddings | `services.ingest_context` and `services.retrieve_context` -> `embed_texts`/`embed_query` | Uses fallback on exception; missing circuit check and success/failure records. |
| artifacts | `tasks.generate_artifact` -> deterministic/PPTX/canvas generators | No provider-health circuit integration yet; should use `artifacts` provider key for expensive artifact jobs. |
| status APIs | `status.provider_statuses`, `ProviderHealthSerializer` | Status helper sanitizes `has_error`; authenticated serializer exposes `last_error`. |

## Step 1: Design circuit integration contract

- [x] Define provider names/types consistently

**Circuit integration contract:**

Provider keys:
- STT: `faster-whisper`
- Local LLM: `ollama`
- Workspace OpenAI: `openai:{workspace_id}` for private workspace-scoped credential health; public aggregate status uses `openai` only if exposed later.
- Search: `searxng`
- Embedding: `embedding`
- Artifact generation: `artifacts`
- Agent workflow: `agno`
- [x] Define thresholds/cooldowns/defaults

Thresholds/defaults:
- Use existing `PROVIDER_FAILURE_THRESHOLD` default `3` and `PROVIDER_COOLDOWN_SECONDS` default `300`.
- Clamp invalid threshold/cooldown to at least 1 in `record_provider_failure`.
- Keep provider retry limits bounded by existing per-provider settings; circuit check must happen before expensive/model/network work.
- [x] Define safe status fields

Safe status fields:
- Public `/api/health/` remains dependency-only liveness/readiness and must not fail because AI provider degraded.
- Status payload exposes provider, status, failure_count, circuit_open, circuit_open_until, checked_at, has_error only; no raw last_error.
- Authenticated provider health serializer should omit raw `last_error` and expose `has_error` + `circuit_open`.
- [x] Define open-circuit behavior

Open-circuit behavior:
- `assert_provider_available` raises `ProviderCircuitOpen` before expensive work.
- Open-circuit skips do not call `record_provider_failure`, do not increment `failure_count`, and do not refresh `circuit_open_until`; only real attempted provider calls can move health worse.
- Async jobs mark job/entity failed or degraded with sanitized message and emit normal failure events.
- Embedding paths: `EMBEDDINGS_ENABLED=False` means intentional fallback and no ProviderHealth write; live embedding exception records one `embedding` failure then falls back; open `embedding` circuit skips model load/call and falls back without incrementing health.
- Artifact paths: `artifacts` circuit protects generated artifact jobs only (`generate_artifact`) because PPTX/canvas/file generation can consume CPU/disk. Deterministic template failures update artifact/job state and record `artifacts` failure only when generation was attempted; open circuit skips generation without extending circuit.
- Status/readiness `EXPECTED_PROVIDERS` includes stable global providers: `faster-whisper`, `ollama`, `searxng`, `embedding`, `artifacts`, `agno`. Workspace-scoped OpenAI rows stay private as `openai:{workspace_id}` and are excluded from public/global readiness; authenticated provider-health list may show exact rows visible to admin APIs but without raw errors.
- User/job/event/provider error strings must use `safe_error` or bounded generic provider-unavailable text for provider/circuit failures; no secrets, prompts, request payloads, or stack traces in status/events.
- Successful provider call resets failure count and closes circuit.
- [x] Plan review complete
- [x] Address R001 contract revision: open-circuit accounting, status inclusion, embedding disabled/failure semantics, artifact scope, sanitized message policy

## Step 2: Integrate circuit checks into providers

- [ ] Add availability checks before expensive operations
- [ ] Record provider success/failure around existing paths
- [ ] Ensure sanitized user/log errors

## Step 3: Surface honest provider status

- [ ] Update status/health output safely
- [ ] Keep public health suitable for uptime checks
- [ ] Document degraded/down interpretation

## Step 4: Add integration tests

- [ ] Create `test_provider_circuit_integration.py`
- [ ] Cover success reset behavior
- [ ] Cover repeated failure circuit open
- [ ] Cover open-circuit short-circuiting
- [ ] Cover sanitized status output

## Step 5: Verification

- [ ] Run targeted provider circuit tests
- [ ] Run `cd apps/api && python manage.py check`
- [ ] Run full configured gates when feasible
- [ ] Run `git diff --check`

## Step 6: Delivery

- [ ] Update docs if affected
- [ ] Record uncovered provider paths
- [ ] Create `.DONE`

## Reviews

| Step | Type | Status | Notes |
|------|------|--------|-------|
| Step 1 | Plan | Pending | Plan-review checkpoint |
| Step 5 | Code | Pending | Review whole implementation before delivery |

## Discoveries

| Date | Item | Notes |
|------|------|-------|

## Blockers

| Date | Blocker | Resolution |
|------|---------|------------|

| 2026-05-22 08:58 | Task started | Runtime V2 lane-runner execution |
| 2026-05-22 08:58 | Step 0 started | Preflight |
| 2026-05-22 09:02 | Review R001 | plan Step 1: REVISE |
| 2026-05-22 09:03 | Review R001 | plan Step 1: APPROVE |
