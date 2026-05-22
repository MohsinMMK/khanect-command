# TP-026: Provider Health Circuit Integration — Status

**Status:** 🟡 In Progress
**Iteration:** 1
**Current Step:** Step 0: Preflight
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

- [ ] Define provider names/types consistently
- [ ] Define thresholds/cooldowns/defaults
- [ ] Define safe status fields
- [ ] Define open-circuit behavior
- [ ] Plan review complete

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