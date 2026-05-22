# R001 Plan Review — Step 3: Surface honest provider status

Verdict: APPROVE

## Good

- Fixes prior auth leak: scoped `openai:{workspace_id}` rows excluded for non-staff; staff/admin only can see internal keys.
- Keeps `/api/status/` public/global payload limited to stable `EXPECTED_PROVIDERS`; scoped OpenAI rows excluded.
- Stabilizes provider status schema for unknown rows with `circuit_open_until: None` and `has_error: False`.
- Removes raw `last_error`; exposes `has_error`/`circuit_open` only.
- Defines `provider` vs `display_provider` semantics without colliding masked scoped rows.
- Keeps `/api/health/` DB/liveness-only; AI provider degradation will not break uptime checks.
- Includes docs checklist for provider failure recovery plus runtime/readiness docs.

## Watch during implementation

- Ensure `ProviderHealthViewSet.get_queryset()` enforces staff filter, not serializer-only masking.
- Ensure staff scoped rows still omit raw `last_error` and never expose secrets/payloads.
- Update existing health/status tests for added `embedding` and `artifacts` expected providers.
- Add Step 4 test proving `/api/status/` excludes `openai:{workspace_id}` and raw errors.
