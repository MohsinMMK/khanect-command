# R001 Plan Review — Step 4: Add integration tests

Verdict: REVISE

## Blocking gaps

1. Step 4 plan too thin. STATUS only repeats task checklist. Need concrete test matrix before implementation.

2. Missing provider-path coverage. Tests must cover at least one real async task path for each new/changed integration group:
   - `ollama` or `faster-whisper` success resets existing failed/open state.
   - repeated attempted failures open circuit.
   - open circuit short-circuits provider call and does not increment `failure_count` or extend `circuit_open_until`.
   - new Step 2 paths: `embedding`, `artifacts`, `agno`, plus scoped `openai:{workspace_id}` privacy if feasible.

3. Missing assertion for “no hammering”. Open-circuit tests must patch provider/generator/model functions and assert not called. Also assert health row unchanged after skip.

4. Missing status privacy tests. Need assert `/api/status/` excludes raw `last_error`, scoped `openai:{workspace_id}`, prompts, file paths, API keys/secrets; includes safe fields only. Also test serializer/view masks scoped OpenAI via `display_provider` and hides raw errors.

5. Missing disabled-embedding semantics. Need test `EMBEDDINGS_ENABLED=False` fallback does not create/write `ProviderHealth`. Enabled open circuit should fallback without model call and without increment.

## Required plan additions

Add table to STATUS before coding:

| Scenario | Code path | Patch target | Assertions |
|---|---|---|---|
| success reset | `generate_with_ollama` or STT task | provider returns ok | `status=ok`, `failure_count=0`, `circuit_open_until=None`, job succeeds |
| repeated failure opens | `run_searxng_search` or artifact generation | provider/generator returns failure/raises | `status=down`, threshold count, circuit future, job dead-letter/failed |
| open circuit skips | task with existing open row | provider class/function | provider not called, job/entity failed/degraded safe message, failure count unchanged |
| embedding disabled | `ingest_context`/`retrieve_context` | `EMBEDDINGS_ENABLED=False` | fallback used, no `ProviderHealth(embedding)` row |
| embedding open | `ingest_context` or `retrieve_context` | `embed_texts`/`embed_query` | embed function not called, fallback used, no increment |
| artifacts open | `generate_artifact` | `generate_artifact_content` | generator not called, artifact/job failed safe message, no increment |
| agno open | `process_agentic_workflow` | `build_agentic_plan` | planner not called, workflow/job failed safe message, no increment |
| status sanitized | `/api/status/` + provider health serializer/view | seeded rows incl `openai:<workspace_id>` secrets | no `last_error`, no scoped key in public status, no secret strings, `has_error` true, `display_provider=openai` |

## Non-blocking guidance

- Use `override_settings(PROVIDER_FAILURE_THRESHOLD=1, PROVIDER_COOLDOWN_SECONDS=60)` for deterministic failure/open tests.
- Prefer direct task function calls with mocks, not Celery worker.
- Keep tests CPU-only: no real Whisper/Ollama/SearXNG/FastEmbed/PPTX/network calls.
- Existing tests already cover helper primitives in `test_provider_foundation.py`; new file should prove integration boundaries, not duplicate helpers.
- Patch exact imported names used by code (`core.tasks.OllamaProvider`, `core.tasks.generate_artifact_content`, `core.services.embed_texts`, etc.).

