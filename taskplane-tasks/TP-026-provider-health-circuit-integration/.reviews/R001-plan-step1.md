# R001 Plan Review — Step 1

Verdict: **Changes requested before Step 2.** Contract good direction, but needs sharper semantics to avoid circuit churn and hidden provider gaps.

## Blocking issues

1. **Open-circuit skip currently risks extending circuit forever.**
   Existing task pattern catches `ProviderCircuitOpen` then calls `record_provider_failure(...)`, which increments `failure_count` and refreshes `circuit_open_until`. Step 1 contract must say open-circuit short-circuit does **not** count as new provider failure. Job/entity can fail/degrade, but provider health should not re-open/extend unless real call attempted.

2. **Expected provider/status list incomplete.**
   Contract adds `embedding`, `artifacts`, `agno`, and `openai:{workspace_id}`, but current `EXPECTED_PROVIDERS` only has `faster-whisper`, `ollama`, `searxng`, `agno`. Step 1 must define which provider keys appear in status/readiness and how workspace-scoped OpenAI rolls up safely. Otherwise tests/status will miss new circuit coverage.

3. **Artifact provider semantics unclear.**
   Current artifacts are deterministic/local templates plus PPTX file generation, not external provider. If using `artifacts` circuit, define whether all artifact kinds use it or only expensive/PPTX/canvas paths. Also define whether local deterministic failures should affect ProviderHealth or only JobRun/artifact state.

4. **Embedding fallback behavior must distinguish outage from disabled mode.**
   Contract says embedding paths fall back and record degraded health. Need explicit rule:
   - `EMBEDDINGS_ENABLED=False`: no degraded provider record; this is intentional local fallback.
   - live embedding exception: record failure once, fallback.
   - circuit open: skip model load/call, fallback, do not increment failure count.

## Non-blocking adjustments

- Use existing helper name `assert_provider_available` unless adding intentional alias `ensure_provider_available`; avoid plan/code drift.
- Define sanitized error string for user/event payloads. Raw `str(exc)` currently flows into jobs/events/artifacts; contract should require `safe_error` or equivalent for circuit/provider failures.
- Provider key `embedding` is acceptable, but `fastembed` or `fastembed:{model}` would be more precise. Pick one and document no model-name secrets risk.
- Serializer change omitting `last_error` from authenticated `ProviderHealthSerializer` is good, but plan should call out test/API update impact.
- Add tests for “open circuit skip does not call provider and does not increment/extend health,” not only “short-circuits provider calls.”

## Required STATUS.md update

Before Step 2, amend Step 1 contract with:

- Open-circuit health accounting rule: no extra `record_provider_failure` on `ProviderCircuitOpen` skips.
- Full status/readiness provider inclusion rules for `embedding`, `artifacts`, `agno`, and workspace OpenAI aggregation/suppression.
- Disabled vs failed embedding behavior.
- Artifact scope.
- Sanitized error/message policy.

