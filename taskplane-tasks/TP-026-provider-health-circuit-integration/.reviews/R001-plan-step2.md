# R001 Plan Review — Step 2

Verdict: **REVISE**

Step 2 direction fits contract, but plan too vague for risky provider boundaries. Current code has broad `except Exception` blocks that will violate Step 1 unless implementation explicitly splits circuit-open, validation, provider-call, and persistence failures.

## Required revisions

1. **Add explicit `ProviderCircuitOpen` handling for every wrapped path.**
   - `assert_provider_available(...)` currently sits inside broad `except Exception` in STT, Ollama, summary, search.
   - Existing handlers call `record_provider_failure(...)`, so open circuit would increment failures and extend cooldown.
   - Step 1 says open-circuit skips must not record failure or refresh `circuit_open_until`.
   - Plan must add dedicated `except ProviderCircuitOpen` branches or helper wrapper before generic provider failure handling.

2. **Define provider-attempt boundary per path.**
   - Do not record provider failure for local validation/config errors:
     - missing OpenAI credential
     - disabled capability
     - job/research mismatch
     - empty/invalid input
     - DB writes/events failing after provider success
   - Record failure only after actual provider/model/generator attempt fails.
   - Success should record only after provider call succeeded, ideally before unrelated persistence/event work can fail or with carefully scoped try blocks.

3. **OpenAI summary path needs precise order.**
   - Use key `openai:{workspace_id}`.
   - Validate credential/capability first without ProviderHealth writes.
   - Call `assert_provider_available(openai_key)` before decrypt/provider network call.
   - Sanitize user/job/event error; never persist raw API/provider message if it may include secret/prompt.

4. **Embedding integration needs helper-level design.**
   - For `EMBEDDINGS_ENABLED=False`: no ProviderHealth write.
   - For enabled: check `embedding` before `embedding_model()` / `embed_texts` / `embed_query`.
   - On `ProviderCircuitOpen`: fallback without failure increment.
   - On actual embedding exception: one `record_provider_failure("embedding", safe_error(...))`, then fallback.
   - On success: `record_provider_success("embedding")`.
   - Avoid marking provider failure for vector DB query errors after embedding succeeds.

5. **Artifact path must separate circuit from generator failure.**
   - Add `assert_provider_available("artifacts")` before `generate_artifact_content`.
   - On open circuit: fail/degrade artifact/job with sanitized provider-unavailable message, no `record_provider_failure`.
   - On attempted generation exception: record `artifacts` failure.
   - On success: record `artifacts` success.

6. **Sanitized errors must be specified in implementation plan.**
   - Use `safe_error`/bounded generic messages for `JobRun.error_message`, entity `error_message`, event payloads, ProviderHealth `last_error`, logs.
   - Current code uses `str(exc)` in job/entity/events and `record_provider_failure`; plan must replace provider-path user-visible raw errors.

7. **Imports/tests follow from implementation.**
   - Add `ProviderCircuitOpen` and `safe_error` imports where needed.
   - Step 2 can land source only, but plan should name test cases Step 4 will verify, especially “open circuit does not call provider and does not increment failure_count”.

## Suggested implementation shape

- Add small helpers in `provider_health.py` or local task helpers:
  - `provider_unavailable_message(provider) -> str`
  - optional `safe_provider_error(exc) -> str`
- For each provider task/path:
  1. validate local input/config
  2. `assert_provider_available(provider_key)`
  3. attempt provider/generator call
  4. `record_provider_success(provider_key)` on provider success
  5. `except ProviderCircuitOpen`: mark job/entity failed/degraded with generic message; no health write
  6. `except Exception`: record provider failure only if exception occurred inside provider attempt scope

## Approval condition

Revise Step 2 plan in `STATUS.md` with above boundaries before coding. Main blocker: broad exception handlers currently make open circuits worse, not protective.
