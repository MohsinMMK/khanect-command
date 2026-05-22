# R001 Plan Review — Step 1

Verdict: **Approved for Step 2.** Revised contract covers required circuit semantics, provider keys, safe status shape, and open-circuit behavior.

## Checks

- Provider key contract now consistent: `faster-whisper`, `ollama`, `openai:{workspace_id}`, `searxng`, `embedding`, `artifacts`, `agno`.
- Thresholds align with existing settings: `PROVIDER_FAILURE_THRESHOLD=3` default, `PROVIDER_COOLDOWN_SECONDS=300` default, clamped minimum 1.
- Public/internal status split acceptable: public health stays uptime-safe, status omits raw `last_error`, authenticated serializer planned to expose `has_error`/`circuit_open` instead of raw errors.
- Open-circuit accounting fixed: skip does not call provider, does not increment `failure_count`, does not extend `circuit_open_until`.
- Embedding semantics clear: disabled mode no ProviderHealth write; live failure records once then fallback; open circuit falls back without health churn.
- Artifact scope clear: protect generated artifact jobs via `artifacts`; record failure only after attempted generation.
- Workspace OpenAI privacy clear: workspace-scoped rows excluded from public/global readiness.
- Sanitized message policy explicit: use `safe_error` or bounded generic text, no secrets/prompts/payloads/stack traces.

## Required during Step 2/4

- Replace existing task catch paths that currently call `record_provider_failure` after `ProviderCircuitOpen`; tests must assert no increment/extension on open-circuit skip.
- Update `ProviderHealthSerializer` tests because `last_error` removal changes authenticated API response.
- Ensure `EXPECTED_PROVIDERS` includes `embedding` and `artifacts` if status contract says global providers include them.
- Keep helper naming consistent with code: current helper is `assert_provider_available`; only add `ensure_provider_available` if intentional alias with tests.

No Step 1 blocker remains.
