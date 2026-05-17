# BYOK OpenAI Provider Plan

Date: 2026-05-17
Status: Planning draft
Scope: Allow Khanect users/workspaces to bring their own OpenAI API key and use it as an AI provider for summaries, commands, and artifacts.

## Research baseline

As of May 2026:

- OpenAI recommends the Responses API for new text-generation integrations; Chat Completions remains supported but is legacy for new builds.
- Structured Outputs are preferred for JSON-shaped results. They enforce JSON schema adherence better than JSON mode.
- API keys must never be exposed in client-side code. Keys should be stored server-side using environment variables, a key-management service, or encrypted storage.
- Requests should include safety identifiers where practical so abuse can be correlated without exposing secrets.
- For Khanect, OpenAI should be an optional provider with clear degraded/fallback behavior, not a hard dependency.

Primary references:
- OpenAI API deployment checklist: https://developers.openai.com/api/docs/guides/deployment-checklist
- OpenAI authentication docs: https://platform.openai.com/docs/api-reference/authentication
- OpenAI Responses API docs: https://developers.openai.com/api/reference/responses/overview/
- OpenAI Structured Outputs docs: https://platform.openai.com/docs/guides/structured-outputs
- OpenAI safety best practices: https://developers.openai.com/api/docs/guides/safety-best-practices

## Product model

### UX

Add a logged-in app settings area:

- Workspace Settings -> AI Providers
- Provider cards:
  - Local extractive beta
  - Ollama local
  - OpenAI BYOK
- OpenAI setup fields:
  - API key input, write-only
  - Model selector
  - Usage mode: summaries, commands, artifacts
  - Test connection button
  - Remove/revoke key button

### User-visible states

- Not configured
- Configured, untested
- Healthy
- Invalid key
- Rate limited
- Quota exceeded
- Degraded
- Disabled by admin

Never display full key after save. Show only fingerprint, e.g. `sk-...abcd`.

## Security architecture

### Database model

Add `ProviderCredential`:

- `id`
- `workspace_id`
- `created_by_id`
- `provider`: `openai`
- `encrypted_secret`
- `secret_fingerprint`
- `secret_last4`
- `model`
- `enabled`
- `allowed_capabilities`: JSON/list (`summary`, `command`, `artifact`)
- `last_validated_at`
- `last_validation_status`
- `last_error_code`
- `created_at`, `updated_at`, `rotated_at`, `deleted_at`

Encryption:

- Use server-side envelope encryption pattern.
- MVP acceptable: Fernet/AES-GCM app-level encryption with `PROVIDER_CREDENTIAL_ENCRYPTION_KEYS` env var.
- Support key rotation by storing key id/version with ciphertext.
- Never log plaintext secrets.
- Never serialize `encrypted_secret` or plaintext to frontend.

### API endpoints

- `GET /api/workspaces/{id}/providers/`
  - Returns provider configuration metadata only.
- `POST /api/workspaces/{id}/providers/openai/`
  - Save/replace encrypted key and model.
- `POST /api/workspaces/{id}/providers/openai/test/`
  - Performs server-side minimal Responses API call.
- `DELETE /api/workspaces/{id}/providers/openai/`
  - Soft deletes credential and disables provider.
- `PATCH /api/workspaces/{id}/ai-settings/`
  - Select default provider and capabilities.

### Permissions

- Only workspace owner/admin can add, rotate, delete keys.
- Members can use configured provider only through sanctioned jobs.
- Every provider use writes audit event: provider, capability, workspace, user, job id, status, token/cost estimate if available.

## Provider routing

Add provider router:

Priority examples:

1. Workspace-selected provider if healthy and capability allowed.
2. Fallback provider if allowed by workspace policy.
3. Local extractive fallback for summaries.
4. Fail honestly with degraded state.

Provider choices:

- `local_extractive` for safe default summaries.
- `ollama` when local container/model healthy.
- `openai` when workspace BYOK key configured and healthy.

## OpenAI integration

### SDK

Use official Python SDK `openai`.

Recommended call path:

- `OpenAI(api_key=decrypted_key, timeout=...)`
- `client.responses.create(...)` or `client.responses.parse(...)` when SDK supports Pydantic parsing for Responses.
- `store=False` by default for privacy unless user opts into provider-side state.
- Include `user`/safety identifier where SDK/API supports it, using non-PII stable hash: `workspace:{hash}:user:{hash}`.

### Models

Default model options should be configurable server-side. Suggested beta defaults:

- Budget: `gpt-4o-mini` or current low-cost OpenAI model available to account.
- Quality: `gpt-4o` or current quality model.
- Future: allow admin-curated list from env, not arbitrary frontend model text by default.

Need final model names verified at implementation time against current OpenAI docs/account access.

### Structured output schemas

Use strict structured outputs for:

#### Summary

```json
{
  "summary_text": "string",
  "key_points": ["string"],
  "open_questions": ["string"]
}
```

#### Actions/decisions extraction

```json
{
  "decisions": [{"title": "string", "description": "string", "confidence": "number"}],
  "action_items": [{"title": "string", "owner_label": "string", "due_text": "string", "confidence": "number"}],
  "risks": [{"title": "string", "description": "string", "severity": "low|medium|high"}]
}
```

#### Artifact generation

```json
{
  "title": "string",
  "kind": "chart|mermaid|outline|summary",
  "content": "string",
  "warnings": ["string"]
}
```

## Reliability

### Celery

- Keep OpenAI work on existing `llm` queue.
- Keep concurrency low on VPS.
- Add per-provider timeout and retry policy.
- Retry only transient errors: 429, 500, 502, 503, timeout.
- Do not retry invalid key/quota hard failures.

### Provider health

Extend `ProviderHealth`:

- Provider can be global (`ollama`) or workspace-scoped (`openai:{workspace_id}`).
- Track:
  - status
  - failure_count
  - last_error_code
  - last_error_message redacted
  - circuit_open_until

### Idempotency

- Provider test endpoint: idempotent enough; no durable job needed.
- Summary/artifact/command jobs retain existing idempotency keys.
- Job input should store provider id/fingerprint, not decrypted key.

### Observability

- Structured logs:
  - provider name
  - model
  - status code
  - duration
  - token usage if available
  - job id
  - workspace id
- Never log prompt if it may contain sensitive transcript unless debug explicitly enabled and redacted.
- Never log API key.

## Data/privacy policy

User-facing copy must say:

- If OpenAI provider is enabled, selected meeting content is sent to OpenAI using user's API key.
- Khanect stores key encrypted server-side.
- Khanect does not expose key back to browser after save.
- User can remove key any time.
- Costs bill to user's OpenAI account.

## Implementation phases

### Phase 1: Backend credential foundation

- Add encryption config/env validation.
- Add `ProviderCredential` model/migration.
- Add serializer that only accepts key write-only.
- Add metadata-only response serializer.
- Add unit tests for encryption, redaction, permissions.

### Phase 2: OpenAI provider adapter

- Add `OpenAIProvider` class.
- Add OpenAI SDK dependency with pinned version.
- Implement Responses API summary call.
- Implement structured output parsing and fallback validation.
- Map OpenAI errors to provider health states.
- Add tests with mocked SDK.

### Phase 3: Provider router

- Add provider selection setting per workspace.
- Route summary updates through selected provider.
- Preserve local extractive fallback when OpenAI disabled/fails if workspace allows fallback.
- Add job output metadata: provider, model, fallback used.

### Phase 4: Settings UI

- Add workspace AI provider settings card.
- Save/replace key.
- Test connection.
- Show status/fingerprint.
- Allow capability toggles.
- Add honest privacy/cost notice.

### Phase 5: Commands/artifacts

- Route selected command types through provider router.
- Add structured output schemas for actions/decisions/artifacts.
- Keep deterministic/local handlers for basic beta commands where possible.

### Phase 6: Production hardening

- Add rate limits on provider test and job dispatch.
- Add audit events.
- Add admin kill switch: `OPENAI_BYOK_ENABLED=0`.
- Add backup/restore check for encrypted credential records.
- Add key rotation documentation.

## Acceptance criteria

- User can save OpenAI key without key appearing in logs, DB plaintext, API responses, or browser storage.
- User can test key and see provider status.
- Workspace can select OpenAI for summaries.
- Summary job succeeds via mocked OpenAI in tests.
- If key invalid, job fails honestly and circuit opens.
- If OpenAI disabled or missing, current local extractive fallback still works.
- Production health endpoint remains 200.
- Tests cover encryption, permissions, provider routing, OpenAI adapter, UI states.

## Open decisions

1. Credential scope: per workspace or per individual user?
2. Cost control: allow all members to use owner's key or only admins?
3. Privacy mode: `store=false` always, or configurable?
4. Provider fallback: auto fallback to local extractive or fail when OpenAI fails?
5. Model policy: admin-curated models only, or user-entered custom model id?
