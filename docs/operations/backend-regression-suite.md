# Backend Regression Suite

**Updated:** 2026-05-16

## Purpose

Backend pytest coverage protects v1.1 reliability flows while v1.2 stabilization changes frontend dependencies, tests, and release gates.

The release gate smoke script complements pytest. It does not replace backend regression tests.

## Run commands

From repo root:

```bash
cd apps/api
python -m pytest core/tests
```

If local `.venv` lacks pytest, use uv with dev extras:

```bash
cd apps/api
uv run --extra dev pytest core/tests
```

Focused examples:

```bash
cd apps/api
python -m pytest core/tests/test_auth_workspace.py
python -m pytest core/tests/test_meeting_dashboard.py
python -m pytest core/tests/test_command_workflow.py
python -m pytest core/tests/test_phase17_regression_gate.py
python -m pytest core/tests/test_celery_queue_dead_letter.py
```

## Critical flow map

| Flow | Test file |
|---|---|
| Session auth, CSRF, workspace isolation, idempotency | `apps/api/core/tests/test_auth_workspace.py` |
| Meeting create/list/end/snapshot, transcript, artifact visibility | `apps/api/core/tests/test_meeting_dashboard.py` |
| Meeting commands, command worker, unsupported/error honesty | `apps/api/core/tests/test_command_workflow.py` |
| Health/status dependencies, provider degradation | `apps/api/core/tests/test_health_status.py` |
| Celery queue routing, JobRun attempt guards, retry/dead-letter behavior, outbox replay durability | `apps/api/core/tests/test_celery_queue_dead_letter.py` |
| Provider circuit breaker, JobRun lifecycle, dead-letter events | `apps/api/core/tests/test_provider_foundation.py` |
| LLM/search job endpoints and task outcomes | `apps/api/core/tests/test_provider_jobs.py` |
| Ollama adapter request/timeout/retry/failure behavior | `apps/api/core/tests/test_ollama_provider.py` |
| SearXNG adapter normalization/degraded behavior | `apps/api/core/tests/test_searxng_provider.py` |
| faster-whisper audio upload/transcription/job/provider behavior | `apps/api/core/tests/test_audio_transcription.py` |
| Meeting summaries, CPU-bounded prompt context, circuit-open behavior | `apps/api/core/tests/test_summary_workflow.py` |
| Decisions/actions/intelligence structure APIs | `apps/api/core/tests/test_meeting_intelligence_structures.py` |
| Integrated intelligence snapshot/workflow state | `apps/api/core/tests/test_intelligence_workflows.py` |
| Structured log redaction and request/job/provider/task fields | `apps/api/core/tests/test_structured_logging.py` |
| Production env safety validator | `apps/api/core/tests/test_production_env_validation.py` |
| Critical coverage inventory guard | `apps/api/core/tests/test_phase17_regression_gate.py` |

## Release gate relationship

After pytest passes, run release gate smoke against local or VPS Compose deployment:

```bash
python scripts/release-gate-smoke.py
```

Release gate validates deployed service behavior: health/status, auth/workspace, meeting dashboard, provider/job paths, and backup/restore when enabled.

## Failure handling

- Do not skip or xfail failing tests to pass beta gates.
- If environment setup is missing, record exact missing dependency and fix environment before interpreting test failures. Example: local pytest without Docker DB can fail with `psycopg.OperationalError: failed to resolve host 'db'`; start the Compose database or run in the approved Compose/VPS environment before treating that as an application regression.
- If a critical test file is renamed, update `apps/api/core/tests/test_phase17_regression_gate.py` in same change.
