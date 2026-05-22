# R001 Code Review — Step 2

Status: REVISE

## Findings

1. P1 — Raw provider exceptions still hit task failure logs.
   - `apps/api/core/tasks.py:43-45` logs `error=str(exception or "task failed")` in Celery `task_failure` signal.
   - Provider call branches sanitize DB/event/provider-health messages, then re-raise original exception. Celery signal logs raw exception text. Provider exception can include URL, body, prompt, token, path, etc.
   - Fix: use `safe_error(exception or "task failed")` in `log_task_failed`; keep no stack/body/secrets in structured task logs.

2. P2 — Summary provider success recorded after persistence, not provider boundary.
   - `apps/api/core/tasks.py:592-595` records OpenAI/Ollama success only after summary fields save succeeds.
   - Contract says success immediately after provider result, before DB writes/events, so DB/persistence failure cannot suppress circuit reset.
   - Fix: move `record_provider_success(openai_provider)` / `record_provider_success("ollama")` into provider branches after successful provider response/parse boundary, before `summary.save(...)`.

3. P2 — Existing summary circuit-open test now fails.
   - `apps/api/core/tests/test_summary_workflow.py` expects `summary.error_message` contains raw `"ollama circuit open"`.
   - New code writes generic `"ollama provider temporarily unavailable"`.
   - Fix now or in Step 4 test update, but current suite is red until expectation changes.

## Good

- Open-circuit branches avoid `record_provider_failure`, preserving failure count/cooldown.
- Embedding fallback semantics good: enabled provider failure records once; open circuit falls back without increment; disabled fallback avoids ProviderHealth writes.
- Most provider success placements now before DB/event work: STT, generate Ollama, Agno, SearXNG, artifacts, embeddings.
- User/entity failure messages mostly sanitized via `safe_error` / generic unavailable text.

## Verification

- Ran required diffs.
- Tried targeted summary test: `cd apps/api && python manage.py test ...`; failed locally because `python` command missing, not because test result.
