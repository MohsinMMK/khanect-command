# Code Review: Step 2 — Provider circuit integration

Status: REVISE

Findings:

1. `update_meeting_summary` no longer records provider failure when LLM returns unusable summary payload. Lines `apps/api/core/tasks.py:541-556` parse provider output before `record_provider_success`, but outer `except` no longer calls `record_provider_failure`. If Ollama/OpenAI returns `ok=True` with malformed/non-schema text, summary fails yet provider health stays unchanged, so repeated bad model output never opens circuit. Fix: treat parse/contract failures from provider output as provider failure, or move parsing into provider-attempt boundary and record failure before raising.

2. OpenAI circuit-open user error leaks workspace-scoped provider key. `apps/api/core/tasks.py:608-609` builds message from `openai:{summary.workspace_id}` and stores/emits it. User/event sees internal workspace UUID. Fix: keep health key `openai:{workspace_id}` for lookup, but use generic display provider `openai` in `provider_unavailable_message`.

3. Unused import in `apps/api/core/services.py:18`: `safe_error`. Ruff dev gate may fail with F401. Remove import.

Verification:
- `cd apps/api && python manage.py test core.tests.test_summary_workflow --verbosity=2` failed: `python: command not found`.
- `cd apps/api && python3 manage.py test core.tests.test_summary_workflow --verbosity=2` failed: `ModuleNotFoundError: No module named 'django'`.
