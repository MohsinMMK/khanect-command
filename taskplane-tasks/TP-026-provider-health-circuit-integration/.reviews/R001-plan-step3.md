# R001 Plan Review — Step 3: Surface honest provider status

Verdict: REVISE

## Must fix

1. `ProviderHealthViewSet` auth scope too broad.
   - Current viewset returns all `ProviderHealth` rows to any authenticated user.
   - Plan masks `openai:{workspace_id}` to `openai`, but still leaks presence/count/status of other workspace BYOK providers.
   - Fix plan: either exclude scoped provider rows from this endpoint unless staff/admin, or define clear permission/filter rule. Mask alone not enough.

2. Status schema must be stable for unknown providers.
   - Existing `provider_statuses()` unknown row lacks `circuit_open_until` and `has_error`.
   - Step contract says schema includes `provider`, `status`, `failure_count`, `circuit_open`, `circuit_open_until`, `checked_at`, `has_error`.
   - Fix plan: unknown rows include `circuit_open_until: None`, `has_error: False`.

## Should fix

3. Define `display_provider` behavior precisely.
   - Plan says add `display_provider` and mask scoped OpenAI rows as `openai` in serialized provider/display fields.
   - If `provider` itself is changed to `openai`, clients lose stable row key and duplicate rows may collide.
   - Better: keep internal `provider` only where authorized, otherwise exclude scoped rows; if exposed, use `display_provider` for masked value and do not expose workspace UUID.

4. Confirm docs touched beyond failure recovery if status semantics changed.
   - Public health vs detailed status semantics affect ops readiness/runtime docs maybe.
   - Plan should explicitly check `provider-runtime-mode.md` and `beta-operations-readiness.md`, update if stale.

## Good

- Adds missing expected providers: `embedding`, `artifacts`.
- Keeps `/api/health/` DB/liveness-only, suitable for uptime checks.
- Keeps scoped OpenAI out of public/global readiness.
- Removes raw `last_error` from public/status serializer path.
- Documents degraded/down/circuit-open interpretation.

## Required plan revision

Revise Step 3 plan with:
- scoped provider endpoint authorization/filtering rule
- stable unknown-provider schema
- exact serializer field semantics for `provider` vs `display_provider`
- docs checklist for affected ops docs
