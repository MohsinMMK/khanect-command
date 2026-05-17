# Phase 22 Context — BYOK OpenAI Provider

## Current system
- Backend: Django/DRF/Celery in `apps/api`.
- Frontend: Vite React in `apps/web`.
- Auth: session auth, workspaces owned by user.
- Summary job: `request_summary_update()` creates `JobRun(provider="ollama")`, Celery task `update_meeting_summary()` runs provider logic.
- Production currently has `OLLAMA_ENABLED=0`; local extractive fallback was added so summary does not call missing `ollama` DNS.

## Files likely touched
- `apps/api/config/settings.py`
- `apps/api/core/models.py`
- `apps/api/core/migrations/0007_*.py`
- `apps/api/core/serializers.py`
- `apps/api/core/views.py`
- `apps/api/core/urls.py`
- `apps/api/core/providers.py`
- `apps/api/core/services.py`
- `apps/api/core/tasks.py`
- `apps/api/pyproject.toml`
- `apps/web/src/api.ts`
- `apps/web/src/main.tsx`

## Security constraints
- Do not print or return API key after save.
- Do not store key in browser localStorage.
- Store encrypted server-side.
- Logs/JobRun input must use provider/fingerprint only, never decrypted key.
- OpenAI requests default to `store=false`.

## Product constraints
- Workspace owner/admin manages key.
- No auto fallback when OpenAI selected and fails.
- Curated model list plus custom model ID.
- UI honest: invalid/missing/rate-limited/degraded states visible.

## Implementation notes
- MVP encryption can use Fernet from `cryptography` with `PROVIDER_CREDENTIAL_ENCRYPTION_KEYS` env var.
- OpenAI adapter imports SDK inside method so app can fail gracefully if dependency/env missing.
- Provider credential metadata returns `secret_last4` and `secret_fingerprint`, not ciphertext.
