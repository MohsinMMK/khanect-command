# Testing Patterns

**Analysis Date:** 2026-05-16

## Test Framework

**Backend Runner:**
- pytest `>=8.4,<9.0` with pytest-django `>=4.11,<5.0`.
- Config in `apps/api/pyproject.toml`.
- `DJANGO_SETTINGS_MODULE = "config.settings"`.
- Test discovery: `tests.py`, `test_*.py`, `*_tests.py`.

**Frontend Runner:**
- `tsx` script for reducer/state smoke test.
- Script: `npm run test:phase12` in `apps/web/package.json`.
- No Vitest/Jest/Playwright config found.

**Assertion Libraries:**
- Backend: pytest assertions and Django test client assertions.
- Frontend: Node `assert` imported in `apps/web/src/phase12-smoke.test.ts`.

## Run Commands

```bash
cd apps/api
pytest                              # Run backend tests
pytest core/tests/test_health_status.py  # Run one backend test file

cd apps/web
npm run test:phase12                # Run frontend reducer smoke test
npm run build                       # TypeScript + Vite build verification

bash scripts/check-local.sh         # Local aggregate check script
python scripts/release-gate-smoke.py # Release gate smoke checks
```

## Test File Organization

**Backend Location:**
- Tests live in `apps/api/core/tests/`.
- Naming: `test_<feature>.py`.
- Current files include:
  - `apps/api/core/tests/test_audio_transcription.py`
  - `apps/api/core/tests/test_auth_workspace.py`
  - `apps/api/core/tests/test_command_workflow.py`
  - `apps/api/core/tests/test_health_status.py`
  - `apps/api/core/tests/test_intelligence_workflows.py`
  - `apps/api/core/tests/test_meeting_dashboard.py`
  - `apps/api/core/tests/test_meeting_intelligence_structures.py`
  - `apps/api/core/tests/test_ollama_provider.py`
  - `apps/api/core/tests/test_production_env_validation.py`
  - `apps/api/core/tests/test_provider_foundation.py`
  - `apps/api/core/tests/test_provider_jobs.py`
  - `apps/api/core/tests/test_searxng_provider.py`
  - `apps/api/core/tests/test_structured_logging.py`
  - `apps/api/core/tests/test_summary_workflow.py`

**Frontend Location:**
- Smoke test lives alongside frontend source: `apps/web/src/phase12-smoke.test.ts`.
- No separate `tests/` or `__tests__/` tree found for frontend.

**Structure:**
```text
apps/api/core/
├── tests/
│   ├── test_auth_workspace.py
│   ├── test_command_workflow.py
│   ├── test_health_status.py
│   └── ...
└── *.py

apps/web/src/
├── phase12-smoke.test.ts
├── meetingReducer.ts
└── components/
```

## Test Structure

**Backend Patterns:**
- Tests use Django `Client` for endpoint-level behavior.
- Tests create users/workspaces/meetings directly through ORM factories inline.
- Auth tests call login/session endpoints and assert workspace isolation.
- Provider tests mock or fake provider calls rather than requiring live Ollama/SearXNG when possible.
- Job tests inspect persisted `JobRun`, provider health, and emitted events.

**Typical Backend Shape:**
```python
def test_feature_behavior(db):
    # arrange: create user/workspace/meeting/model rows
    client = Client(HTTP_HOST="localhost")

    # act: call endpoint or service/task
    response = client.get("/api/health/")

    # assert: status code, JSON fields, database state, outbox/job state
    assert response.status_code == 200
```

**Frontend Patterns:**
- `phase12-smoke.test.ts` imports reducer and API/event shapes.
- Uses explicit event objects to verify reducer merge/sort behavior for decisions, action items, commands, summaries, and artifacts.
- Intended as lightweight smoke, not full component/browser testing.

## Mocking

**Backend:**
- Use Django test client and ORM objects for integration-style tests.
- Patch provider/client boundaries for Ollama/SearXNG/faster-whisper behavior where live services are not required.
- Use provider health rows to assert circuit behavior.
- Avoid mocking internal service functions when verifying data-first/event/job flows.

**Frontend:**
- No mocking framework configured.
- Smoke test uses direct function invocation and fixture objects.

**What to Mock:**
- External provider calls: Ollama HTTP, SearXNG HTTP, faster-whisper model execution.
- Celery dispatch when endpoint tests should not run worker logic.
- Environment variables for production validation tests.

**What NOT to Mock:**
- Model relationships and workspace ownership checks.
- Reducer merge logic.
- Idempotency replay behavior if testing duplicate requests.

## Fixtures and Factories

**Current Pattern:**
- Inline test data creation is common.
- Django `get_user_model()` and ORM `objects.create()` / `get_or_create()` used in tests and smoke scripts.
- No shared factory library (factory_boy/model_bakery) found in dependencies.

**Recommended Local Factory Style:**
```python
def create_workspace_with_user(username="user"):
    user = get_user_model().objects.create_user(username=username, password="pass")
    workspace = Workspace.objects.create(name="Test", slug=f"test-{username}", owner=user)
    return user, workspace
```

## Coverage

**Requirements:**
- No coverage threshold/config found.
- Tests focus on reliability-critical flows: auth/workspace isolation, idempotency, provider health, jobs, summaries, commands, dashboard snapshots.

**Coverage Gaps:**
- No frontend component/unit runner beyond reducer smoke.
- No browser E2E harness found.
- No explicit coverage report command found.

## Test Types

**Backend Unit/Integration Tests:**
- Most tests are Django integration tests that exercise API endpoints/services with database.
- Examples: `test_auth_workspace.py`, `test_meeting_dashboard.py`, `test_command_workflow.py`.

**Provider Tests:**
- Provider foundation/job/search/LLM tests under `apps/api/core/tests/` validate provider wrappers, circuit behavior, and job outcomes.
- Examples: `test_ollama_provider.py`, `test_searxng_provider.py`, `test_provider_jobs.py`, `test_provider_foundation.py`.

**Workflow Tests:**
- Summary/command/intelligence tests validate async workflow shape and persisted artifacts.
- Examples: `test_summary_workflow.py`, `test_intelligence_workflows.py`, `test_meeting_intelligence_structures.py`.

**Smoke/Gate Tests:**
- `scripts/release-gate-smoke.py` performs release-gate checks against health/status/auth/dashboard flows.
- `scripts/check-local.sh` provides local aggregate command surface.

**Frontend Smoke:**
- `apps/web/src/phase12-smoke.test.ts` verifies reducer behavior without DOM rendering.

## Common Patterns

**Async/Job Testing:**
- Create a `JobRun` or trigger service request.
- Run task or assert dispatch depending on test scope.
- Assert job state plus event/result row.
- Assert provider health on success/failure.

**Workspace Isolation Testing:**
- Create two users/workspaces.
- Authenticate as one user.
- Attempt access to own and other workspace resources.
- Expect own access success and cross-workspace 403/404-style failure.

**Idempotency Testing:**
- Send mutating request with `Idempotency-Key`.
- Repeat same request/key.
- Assert duplicate does not create duplicate rows and response is replayed/consistent.

**Error Testing:**
- Simulate provider failure or invalid input.
- Assert failed job/provider state instead of uncaught exception.
- Assert UI/API remains honest about queued/failed status.

**Snapshot Testing:**
- No snapshot-testing framework found.
- REST meeting snapshot is tested as data payload concept, not Jest snapshot files.

---

*Testing analysis: 2026-05-16*
*Update when test patterns change*
