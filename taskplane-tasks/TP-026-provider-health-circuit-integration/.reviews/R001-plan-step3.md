# R001 Plan Review — Step 3

Status: REVISE

Step 3 plan too thin. Current STATUS only repeats checklist; needs concrete file/field/access decisions before code.

Required revisions:
- `core/status.py`: update `EXPECTED_PROVIDERS` to contract list: `faster-whisper`, `ollama`, `searxng`, `embedding`, `artifacts`, `agno`. Current code omits `embedding` and `artifacts`, so readiness can stay falsely OK.
- `ProviderHealthSerializer`: remove raw `last_error`. Expose `has_error` and computed `circuit_open`; keep `circuit_open_until`, `checked_at`, `failure_count`, `status`. Current serializer leaks raw error to authenticated endpoint.
- Scoped OpenAI rows: define safe behavior for `openai:{workspace_id}`. Public/global status must exclude scoped rows. Authenticated `/api/provider-health/` must not leak other workspaces or raw scoped IDs/errors. Plan should either admin-gate all rows or filter/mask workspace-scoped provider keys.
- Public health split: explicitly leave `/api/health/` DB-only/liveness and HTTP 200/503 behavior unchanged. `/api/status/` may show sanitized provider readiness and should remain HTTP 200 for provider degraded/down, 503 only core dependency down.
- Sanitized status schema: list exact fields for both `/api/status/` providers and `/api/provider-health/`; assert no `last_error`, prompts, file paths, API keys, or workspace secrets in serialized output.
- Docs: update `docs/operations/provider-failure-recovery.md` for embedding/artifacts/Agno, circuit-open meaning, `unknown` expected-provider rows, public health vs detailed status, and OpenAI scoped-provider privacy.

Recommended tests to tee up for Step 4:
- Status includes `embedding` and `artifacts` as expected providers when no rows exist (`unknown`, not omitted).
- ProviderHealth API omits `last_error`, exposes `has_error`/`circuit_open`.
- Open circuit provider degrades readiness but keeps `/api/status/` HTTP 200.
- `/api/health/` ignores provider down state.
- Scoped `openai:{workspace_id}` not exposed on public/global status; authenticated endpoint privacy behavior covered.

Revise plan with concrete implementation choices, then proceed.
