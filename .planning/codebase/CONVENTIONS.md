# Coding Conventions

**Analysis Date:** 2026-05-16

## Naming Patterns

**Files:**
- Python backend modules use `snake_case.py` (`apps/api/core/provider_health.py`, `apps/api/core/middleware.py`).
- Django test files use `test_*.py` under `apps/api/core/tests/`.
- React component files use `PascalCase.tsx` (`MeetingDashboard.tsx`, `CommandPanel.tsx`).
- Frontend utility/state modules use lower/camel names (`api.ts`, `meetingReducer.ts`, `meetingSocket.ts`).
- Planning/reference docs use `UPPERCASE.md` for major docs (`README.md`, `AGENTS.md`, `.planning/STATE.md`).

**Functions:**
- Python functions use `snake_case`: `create_transcript_segment`, `publish_event_after_commit`, `record_provider_failure`.
- Private Python helpers use leading underscore: `_job_fields`, `_artifact_kind`, `_meeting_id_for_event`.
- TypeScript functions use `camelCase`: `apiFetch`, `connectMeetingSocket`, `initialMeetingState`.
- React components use `PascalCase` functions: `MeetingDashboard`, `MeetingList`, `ActivityFeed`.

**Variables:**
- Python settings/constants use `UPPER_SNAKE_CASE`: `CELERY_TASK_ROUTES`, `PROVIDER_TIMEOUT_SECONDS`.
- Python locals use `snake_case`.
- TypeScript locals use `camelCase`.
- TypeScript constants are mixed: lower/camel for local arrays (`lanes`, `kinds`) and uppercase not consistently used.

**Types/Classes:**
- Python classes use `PascalCase`: `Workspace`, `JobRun`, `ProviderHealth`, `MeetingConsumer`.
- Dataclass-like result objects use `PascalCase`: `ProviderResult`, `OllamaGenerationResult`, `SearchProviderResponse`.
- TypeScript component names use `PascalCase`; reducer/action types live in `apps/web/src/meetingReducer.ts`.

## Code Style

**Python Formatting:**
- Ruff configured in `apps/api/pyproject.toml`.
- Target version: `py312`.
- Line length: 100.
- `from __future__ import annotations` appears in most backend modules.
- Standard Django module docstrings used in config/core files.

**TypeScript Formatting:**
- Strict TypeScript enabled in `apps/web/tsconfig.json`.
- JSX uses `react-jsx`.
- Existing code uses semicolons and single quotes in `apps/web/src/*.ts(x)`.
- No Prettier/ESLint config found during mapping.

**Linting:**
- Backend lint tool: Ruff dependency in `apps/api/pyproject.toml`.
- Frontend lint script not present in `apps/web/package.json`.
- Main frontend verification is build plus smoke test.

## Import Organization

**Python Order:**
1. Future import (`from __future__ import annotations`) when used.
2. Standard library imports (`json`, `os`, `logging`, `dataclasses`).
3. Third-party/Django imports (`django.*`, `rest_framework`, `channels`).
4. Relative app imports (`.models`, `.services`, `.logging`).

**TypeScript Order:**
1. External imports (`react`, `react-dom/client`, `lucide-react`).
2. Local modules (`./api`, `./meetingReducer`, `./components/...`).
3. Component imports are explicit file paths; no barrel/index pattern observed.

**Path Aliases:**
- No TypeScript path alias configured in `apps/web/tsconfig.json`.
- Python imports are package-relative inside `core` or app-relative from Django config.

## Error Handling

**Backend Patterns:**
- Request/API expected failures use DRF responses or exceptions inside viewsets.
- Provider failures flow through provider health circuit helpers in `apps/api/core/provider_health.py`.
- Celery jobs should end in explicit success/failure states through helpers in `apps/api/core/jobs.py`.
- Outbox publish errors record attempts/last_error rather than silently vanish.
- Structured error sanitation uses `safe_error` in `apps/api/core/logging.py`.

**Frontend Patterns:**
- `apiFetch` in `apps/web/src/api.ts` centralizes CSRF/idempotency headers and non-2xx error throwing.
- Components usually store UI error text in React state and keep current snapshot visible.
- WebSocket reconnection/backoff logic lives in `apps/web/src/meetingSocket.ts`.

**Reliability Pattern:**
- For mutating backend work, prefer service function that creates data first, emits outbox event second, queues AI third.
- Include `meeting_id` in event payloads so snapshots and WebSocket reducer can correlate.

## Logging

**Framework:**
- Python logging configured in `apps/api/config/settings.py`.
- JSON formatter and structured helpers in `apps/api/core/logging.py`.
- Request-level logs via `RequestLoggingMiddleware` in `apps/api/core/middleware.py`.

**Patterns:**
- Use structured key/value context where possible.
- Sanitize sensitive values before logging.
- Log provider failures and state transitions at service/task boundaries.
- Frontend has no dedicated logging framework; avoid noisy console logging in committed code.

## Comments

**When to Comment:**
- Module docstrings briefly describe module role.
- Comments should explain reliability/security behavior, not obvious code mechanics.
- Production placeholders in `.env.example` document intent without real secrets.

**TODO Comments:**
- No app-source TODO/FIXME pattern found in mapped application code.
- If adding TODOs, include concrete owner/condition or link to planning doc.

## Function Design

**Python:**
- Prefer small service/helper functions with keyword-only parameters for multi-arg domain operations: `store_audio_file(*, workspace, meeting, file_obj, ...)`.
- Use dataclasses for simple provider/result payloads where helpful.
- Keep DB mutation + event emission together in service layer, not scattered across views/tasks.
- Use explicit helper functions for env parsing in settings.

**TypeScript/React:**
- Centralize API calls in `apps/web/src/api.ts`; do not fetch ad hoc from many components.
- Keep event merge logic in `apps/web/src/meetingReducer.ts`; components should not duplicate reducer merge rules.
- Components are function components with hooks.
- Prefer explicit functions for submit/load handlers inside components.

## Module Design

**Backend Exports:**
- Django conventions dominate: modules expose classes/functions directly; no barrel modules.
- Avoid circular imports by importing tasks inside service functions when scheduling Celery work.
- Keep provider-specific clients in dedicated modules (`llm.py`, `search.py`) or provider wrapper module.

**Frontend Exports:**
- Named exports used for most components and helpers.
- No index barrel under `apps/web/src/components/`; import concrete files.
- `api.ts` acts as shared API surface and type/source of endpoint functions.

## Security/State Conventions

- Never commit real `.env` or secret values; use placeholders in `.env.example`.
- Mutating requests should support `Idempotency-Key` if user retry/double-submit risk exists.
- Cross-workspace access must be checked at API boundary and when related objects are supplied.
- Public exposure changes (DNS/proxy/firewall/TLS/public Compose binding) require explicit approval packet.

---

*Convention analysis: 2026-05-16*
*Update when patterns change*
