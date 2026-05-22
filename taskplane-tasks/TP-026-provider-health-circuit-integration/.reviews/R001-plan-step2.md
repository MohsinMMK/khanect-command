# R001 Plan Review — Step 2

Status: APPROVE

Plan now covers required Step 2 integration contract:
- Pre-call `assert_provider_available` before expensive/provider work.
- Dedicated `ProviderCircuitOpen` branches with no `record_provider_failure` increment.
- Attempt boundary separates provider/model failures from DB/event persistence failures.
- STT, Ollama, OpenAI summaries, SearXNG, embeddings, artifacts, Agno all named.
- Sanitized user/job/event errors called out.

Implementation guardrails:
- Import/use `ProviderCircuitOpen` explicitly in task/service modules.
- Use `safe_error` for `last_error`, event payload errors, job/entity errors, and task failure logs where provider errors can surface.
- Record provider success immediately after provider call returns valid result, before DB writes/events.
- Do not record provider failure for validation/config errors, open circuit skips, DB writes, outbox/event errors, or vector query errors after embedding succeeds.
- Embeddings: check circuit before `embed_texts` / `embed_query`, not before fallback mode.
- OpenAI: build key `openai:{workspace_id}` only after credential/capability validation; never expose decrypted secret or raw provider body.

No blocker. Proceed to code.
