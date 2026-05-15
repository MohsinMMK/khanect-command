# Phase 11 Worker Handoff

## Implemented

- Added Django session auth API:
  - `GET /api/auth/csrf/`
  - `GET /api/auth/session/`
  - `POST /api/auth/login/`
  - `POST /api/auth/logout/`
- Tightened private API permissions to authenticated-by-default.
- Scoped workspace queries to `Workspace.owner == request.user`.
- Added server-side active workspace stored in session, with validated `X-Workspace-Id` override.
- Added workspace switch endpoint: `POST /api/workspaces/{id}/switch/`.
- Made workspace fields read-only for scoped create serializers.
- Forced meeting/context/transcript/artifact writes into active authenticated workspace.
- Rejected cross-workspace meeting references for transcript/artifact creates.
- Scoped idempotency keys by authenticated user, active workspace, method, path, and key.
- Wrapped WebSocket routing in `AuthMiddlewareStack` and rejected anonymous/unauthorized meeting connections.
- Added frontend auth/workspace API client, CSRF/session handling, login/logout UI, workspace create/switch UI.
- Added backend tests for AUTHUX-01..04.
- Extended release-gate smoke to cover auth/workspace boundaries.

## Changed Files

- `.planning/REQUIREMENTS.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `apps/api/config/asgi.py`
- `apps/api/config/settings.py`
- `apps/api/core/consumers.py`
- `apps/api/core/middleware.py`
- `apps/api/core/models.py`
- `apps/api/core/serializers.py`
- `apps/api/core/urls.py`
- `apps/api/core/views.py`
- `apps/api/core/migrations/0002_idempotency_scope.py`
- `apps/api/core/tests/__init__.py`
- `apps/api/core/tests/test_auth_workspace.py`
- `apps/web/src/api.ts`
- `apps/web/src/main.tsx`
- `apps/web/src/styles.css`
- `apps/web/src/vite-env.d.ts`
- `apps/web/tsconfig.json`
- `docs/implementation/release-gate.md`
- `scripts/release-gate-smoke.py`

## Validation

- `docker compose -f infra/docker/compose.local.yml config` → OK
- `docker compose -f infra/docker/compose.prod.yml config` → OK
- `python -m py_compile apps/api/manage.py apps/api/config/*.py apps/api/core/*.py apps/api/core/tests/*.py` → OK
- `docker compose -f infra/docker/compose.local.yml exec -T api python manage.py makemigrations --check --dry-run` → OK, no changes detected
- `docker compose -f infra/docker/compose.local.yml exec -T api python manage.py test core.tests.test_auth_workspace -v 1` → OK, 6 tests passed
- `docker compose -f infra/docker/compose.local.yml exec -T web npm run build` → OK
- `python scripts/release-gate-smoke.py --compose-file infra/docker/compose.local.yml` → OK

Latest release-gate smoke evidence:

```json
{
  "auth_workspace": {
    "anonymous_workspaces": 403,
    "login": 200,
    "create_workspace": 201,
    "switch": 200,
    "meeting_create": 201,
    "other_switch": 404,
    "logout": 200,
    "post_logout_workspaces": 403
  },
  "websocket_reconnect": {"first": "connected", "second": "connected"},
  "idempotency": {"first": 201, "second": 201, "mismatch": 409},
  "failed_job": {"job_status": "dead_letter"},
  "backup_restore": {"restored": true}
}
```

## Risks / Notes

- Session auth endpoints are in place; production TLS/cookie secure flags remain Phase 16 hardening.
- Idempotency still does not replay cached responses; it rejects mismatched duplicate bodies and scopes keys safely for Phase 11.
- `Workspace.slug` remains globally unique, so duplicate slug errors can reveal slug existence. Per-owner slug uniqueness can be deferred unless required.
- Frontend is still a compact single-file UI; Phase 12 should split meeting dashboard concerns as it grows.
- VPS was not mutated. Public exposure/DNS/proxy/firewall untouched.

## Recommended Next Step

Run fresh-context review fanout for Phase 11, then apply accepted fixes and commit.
