# Review R001 — Step 2 Plan

Status: REVISE

## Findings

1. Missing explicit Agno integration path.
   - Step 0 matrix says `process_agentic_workflow` records `agno` success/failure but lacks pre-call circuit check.
   - Step 2 plan never names Agno. Generic “provider/model/generator” language too easy to miss.
   - Fix: add Agno bullet: validate workflow/job first, `assert_provider_available("agno")` before `build_agentic_plan`/agent simulation, open circuit marks workflow/job failed or degraded without `record_provider_failure`, attempted agent exceptions record `agno` failure, success records `agno` success before DB/event persistence can taint provider health.

2. Success boundary needs concrete placement for embedding retrieval.
   - Plan says vector DB errors after embedding must not mark provider failed, but not where `record_provider_success("embedding")` goes.
   - Fix: state `retrieve_context` records embedding success immediately after `embed_query` returns, before `CosineDistance` query. `ingest_context` records success immediately after `embed_texts` returns, before chunk writes/upload save.

3. Existing protected tasks still need explicit `ProviderCircuitOpen` handling.
   - Current broad `except Exception` paths will record provider failure for open circuits in STT/Ollama/Search/Summary.
   - Plan mentions split broad handlers, good, but implementation checklist should require this for all current pre-call circuit users, not only new integrations.
   - Fix: list STT, `generate_with_ollama`, Ollama summary, SearXNG search as routes needing open-circuit branches and no failure-count increment.

## Good

- Attempt boundary correct: config/input validate first, circuit check before expensive work, provider success/failure isolated from DB/event errors.
- OpenAI workspace key `openai:{workspace_id}` order good: credential/capability validate, circuit check, decrypt/call.
- Artifact scope good: only `generate_artifact` protected, no circuit extension on open circuit.
- Disabled embeddings semantics good: fallback, no ProviderHealth write.
- Sanitization intent good: `safe_error`/generic messages, no secrets/prompts/stack traces in user/event/status paths.

## Required plan edits before implementation

- Add explicit Agno bullet.
- Add explicit success-record placement for `ingest_context` and `retrieve_context`.
- Add checklist of existing broad `except` provider tasks that must get `ProviderCircuitOpen` branches.

After edits, plan likely approvable.
