# Implementation Plan

## Goal
Deliver Phase 11 auth and workspace UX so browser users can sign in/out, create/switch workspaces, and all private API reads/writes are scoped to authenticated active workspace.

## Tasks
1. **Choose session-auth contract and active workspace mechanism**: Use Django session auth, CSRF-protected JSON endpoints, and server-side active workspace stored in session with optional `X-Workspace-Id` override only after ownership validation.
   - File: `apps/api/core/views.py`
   - Changes: Define shared helpers: `get_owned_workspace_or_404(request, workspace_id)`, `get_active_workspace(request)`, `set_active_workspace(request, workspace)`.
   - Acceptance: Writer path documented in code/tests: active workspace always owned by `request.user`; no JWT/new auth dependency.

2. **Add auth/session serializers**: Add request/response serializers for login, current session, user, and active workspace payloads.
   - File: `apps/api/core/serializers.py`
   - Changes: Add `UserSerializer`, `LoginSerializer`, `AuthSessionSerializer`; make `workspace` read-only on `MeetingSerializer`, `TranscriptSegmentSerializer`, `UploadedContextSerializer`, `GeneratedArtifactSerializer`.
   - Acceptance: API responses expose user id/username/email and workspace ids; create serializers no longer accept client-controlled `workspace` for scoped resources.

3. **Add auth API endpoints**: Implement CSRF bootstrap, session status, login, and logout endpoints.
   - File: `apps/api/core/views.py`
   - Changes: Add `csrf`, `session`, `login_view`, `logout_view` function/class views using `get_token`, `authenticate`, `login`, `logout`; login picks first owned workspace as active if none set.
   - File: `apps/api/core/urls.py`
   - Changes: Register `/api/auth/csrf/`, `/api/auth/session/`, `/api/auth/login/`, `/api/auth/logout/`.
   - Acceptance: Anonymous `GET /api/auth/session/` returns `{authenticated:false}`; valid login creates session; logout clears session.

4. **Tighten global/private permissions**: Require auth by default and keep only health/auth bootstrap public.
   - File: `apps/api/config/settings.py`
   - Changes: Change DRF default permission to `IsAuthenticated`; keep JSON renderer.
   - File: `apps/api/core/views.py`
   - Changes: Set `HealthView` and auth bootstrap/session views to `AllowAny`; set private viewsets to `IsAuthenticated`.
   - Acceptance: Anonymous `GET /api/workspaces/`, `/api/meetings/`, `/api/context-uploads/`, `/api/jobs/` returns 401/403; `/api/health/` still works.

5. **Enforce workspace ownership on REST queries**: Scope all workspace data to current user.
   - File: `apps/api/core/views.py`
   - Changes: `WorkspaceViewSet.get_queryset()` filters `owner=request.user`; `WorkspaceScopedViewSet.get_queryset()` filters `workspace__owner=request.user`; detail/snapshot/search rely on scoped querysets.
   - Acceptance: User A cannot list/retrieve/search/snapshot User B workspace data; unknown or unauthorized ids return 404/403 with no data.

6. **Fix workspace create/switch API**: Remove unsafe fallback owner and add switch endpoint.
   - File: `apps/api/core/views.py`
   - Changes: `WorkspaceViewSet.perform_create()` saves `owner=request.user`; add `POST /api/workspaces/{id}/switch/` action to set session active workspace after ownership check.
   - Acceptance: Authenticated workspace create owner cannot be overridden; switch to another user's workspace rejected.

7. **Force writes into active workspace**: Override create paths to derive workspace from session/header helper and validate related object consistency.
   - File: `apps/api/core/views.py`
   - Changes: For meeting create, save `workspace=active_workspace`; for transcript create, require `meeting.workspace_id == active_workspace.id`; for upload/artifact create, save/validate against active workspace; search uses active workspace unless explicit owned workspace parameter is validated.
   - File: `apps/api/core/services.py`
   - Changes: Keep service signatures if possible, but pass only server-validated workspace and related objects from views.
   - Acceptance: POST body `workspace` ignored/rejected; objects created under active workspace; cross-workspace meeting references rejected.

8. **Harden idempotency scope for auth/workspace writes**: Bind keys to authenticated user and active workspace and avoid poisoning unauthorized requests.
   - File: `apps/api/core/middleware.py`
   - Changes: Run only for authenticated mutating requests after CSRF/auth; compute scope from user id, method, path, active workspace/session/header; return 409 on body mismatch; do not use client body `workspace`.
   - File: `apps/api/core/models.py`
   - Changes: If needed, add user/method/path fields or document deferral if schema change too large; prefer migration with unique scope.
   - New File: `apps/api/core/migrations/00xx_idempotency_scope.py`
   - Acceptance: Same key/body/scope does not collide across users/workspaces; unauthorized request with key does not block later authorized request.

9. **Secure WebSocket meeting access**: Require session-authenticated user before joining meeting group.
   - File: `apps/api/config/asgi.py`
   - Changes: Wrap websocket routes with `AuthMiddlewareStack`.
   - File: `apps/api/core/consumers.py`
   - Changes: In `connect`, reject anonymous users and reject meetings whose workspace owner is not `scope['user']`; only `accept()` after check.
   - Acceptance: Anonymous/unauthorized websocket connect closes before accept; authorized meeting websocket still receives events.

10. **Add frontend API client contract**: Centralize session, CSRF, auth, and workspace calls.
   - File: `apps/web/src/api.ts`
   - Changes: Add `apiFetch` with `credentials:'include'`, CSRF header for unsafe methods, typed helpers: `getCsrf`, `getSession`, `login`, `logout`, `listWorkspaces`, `createWorkspace`, `switchWorkspace`.
   - Acceptance: TypeScript build passes; all UI calls use relative `/api/...` paths through Vite proxy.

11. **Build auth/workspace UI path**: Add signed-out and signed-in states in existing app shell.
   - File: `apps/web/src/main.tsx`
   - Changes: On mount fetch CSRF then session; show login form when unauthenticated; show user identity/logout when authenticated; show workspace list, active workspace selector, create workspace form.
   - File: `apps/web/src/styles.css`
   - Changes: Add form, button, select, header, error/success styles matching current shell/card/panel patterns.
   - Acceptance: User can login, see username, create workspace, switch active workspace, logout; state refreshes after each action.

12. **Add backend auth/workspace tests**: Cover session, ownership, active workspace writes, and anonymous denial.
   - New File: `apps/api/core/tests/test_auth_workspace.py`
   - Changes: Use Django/DRF test client with CSRF where needed; create User A/User B and workspace fixtures.
   - Acceptance: Tests pass for AUTHUX-01..04 and fail against current read-open implementation.

13. **Add frontend build validation**: Ensure UI compiles without new dependency churn.
   - File: `apps/web/package.json`
   - Changes: No new dependency unless strictly required; existing `npm run build` remains validation gate.
   - Acceptance: `cd apps/web && npm run build` succeeds.

14. **Update release gate smoke for auth boundary**: Extend smoke checks to reject anonymous private reads and verify login/workspace flow if test credentials provided.
   - File: `scripts/release-gate-smoke.py`
   - Changes: Add anonymous private endpoint denial assertions; add optional env-driven authenticated smoke: login, create workspace, switch, create meeting under active workspace, logout.
   - File: `docs/implementation/release-gate.md`
   - Changes: Document Phase 11 auth/workspace evidence and required env vars for authenticated smoke.
   - Acceptance: Smoke fails if anonymous private data readable; docs list exact Phase 11 checks.

15. **Run validation contract**: Execute backend, frontend, and manual smoke checks.
   - File: N/A
   - Changes: Run commands listed below.
   - Acceptance: All automated checks pass and manual browser flow matches AUTHUX-01..04.

## Validation Contract
- `AUTHUX-01`: `GET /api/auth/session/` returns anonymous state without private data; `POST /api/auth/login/` with CSRF + valid credentials creates session; `POST /api/auth/logout/` clears session; frontend displays signed-out, signed-in user, and logout state.
- `AUTHUX-02`: authenticated `GET /api/workspaces/` returns only owned workspaces; `POST /api/workspaces/` creates owned workspace; `POST /api/workspaces/{id}/switch/` sets active workspace only if owned; frontend can create and switch.
- `AUTHUX-03`: create meeting/transcript/upload/artifact uses active authenticated workspace, not client `workspace`; cross-workspace related IDs return 403/404/400; idempotency key scope includes user/workspace/method/path.
- `AUTHUX-04`: anonymous users cannot list, retrieve, search, snapshot, or websocket private workspace data; authenticated users cannot access other users' workspace data.
- Commands:
  - `cd apps/api && python manage.py check`
  - `cd apps/api && python manage.py makemigrations --check --dry-run`
  - `cd apps/api && pytest`
  - `cd apps/web && npm run build`
  - `python scripts/release-gate-smoke.py --base-url http://localhost:8000` with Phase 11 env vars when authenticated smoke enabled.

## Files to Modify
- `apps/api/config/settings.py` - DRF default permission tightened to authenticated private API.
- `apps/api/config/asgi.py` - websocket auth middleware stack.
- `apps/api/core/serializers.py` - auth serializers and read-only workspace fields.
- `apps/api/core/views.py` - auth endpoints, active workspace helpers, owner-scoped querysets, create/switch/write enforcement.
- `apps/api/core/urls.py` - auth routes and workspace switch action exposure.
- `apps/api/core/services.py` - accept/use server-validated workspace data from views.
- `apps/api/core/middleware.py` - idempotency scope from authenticated user and active workspace.
- `apps/api/core/models.py` - idempotency scope fields if schema change chosen.
- `apps/api/core/consumers.py` - websocket auth and meeting ownership check.
- `apps/web/src/api.ts` - typed API client for auth/workspace calls with CSRF/session cookies.
- `apps/web/src/main.tsx` - login/logout/authenticated state and workspace create/switch UI.
- `apps/web/src/styles.css` - UI styles for forms, auth header, workspace controls.
- `scripts/release-gate-smoke.py` - Phase 11 auth/workspace smoke checks.
- `docs/implementation/release-gate.md` - Phase 11 validation evidence contract.

## New Files
- `apps/api/core/tests/test_auth_workspace.py` - backend tests for AUTHUX-01..04.
- `apps/api/core/migrations/00xx_idempotency_scope.py` - only if idempotency model scope fields are added.

## Dependencies
- Tasks 1-3 define API contract before frontend work.
- Task 4 must land before security validation in tasks 5-9.
- Tasks 5-7 depend on active workspace helper from task 1.
- Task 8 depends on active workspace mechanism from task 1 and may require migration before tests.
- Task 10 depends on endpoint names from tasks 2-3 and workspace switch from task 6.
- Task 11 depends on API client from task 10.
- Task 12 should be written alongside tasks 3-9; tests define acceptance for backend changes.
- Task 14 depends on stable auth endpoint contract and test credentials strategy.

## Risks
- CSRF/session SPA flow may fail if cookies not sent through Vite/prod proxy; validate `credentials:'include'`, CSRF cookie/header, `CSRF_TRUSTED_ORIGINS`, and cookie secure/samesite settings.
- Existing global unique `Workspace.slug` can leak duplicate slug existence across users; decide whether acceptable for v1.1 or change to per-owner slug in later phase.
- Idempotency response replay is larger than AUTHUX minimum; if not implemented now, document narrowed Phase 11 scope and at least bind keys to user/workspace to avoid cross-tenant collision.
- WebSocket auth uses session cookie; browser websocket through proxy must forward cookies.
- ProviderHealth may be operational rather than workspace-private; default to authenticated access unless product decision says public.
- No existing tests; first test additions may need pytest-django settings fixture cleanup.
