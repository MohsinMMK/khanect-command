# R001 Code Review — Step 3: Surface honest provider status

Verdict: APPROVE

## Findings

None blocking.

## Good

- `/api/status/` provider list now includes `embedding` and `artifacts`, with stable unknown-row schema.
- Scoped provider rows stay out of global status via `provider__in=EXPECTED_PROVIDERS`.
- `ProviderHealthSerializer` removes raw `last_error`; exposes `has_error`, `circuit_open`, `display_provider`.
- Non-staff `ProviderHealthViewSet` excludes scoped provider keys containing `:`; staff keeps internal keys with masked display only.
- Docs updated for public health vs detailed status, degraded/down/circuit-open meaning, and expected providers.

## Verification

- `git diff --check 3bba617e5b7c6fae338b8c0492994dcb087d3564..HEAD` passed.
- `cd apps/api && python manage.py check` could not run: `python: command not found`.
- `cd apps/api && python3 manage.py check` could not run: `ModuleNotFoundError: No module named 'django'`.

## Follow-up for Step 4

- Add tests proving `/api/status/` excludes `openai:{workspace_id}` and raw errors.
- Add tests for `ProviderHealthViewSet` scoped-row filtering for non-staff vs staff.
