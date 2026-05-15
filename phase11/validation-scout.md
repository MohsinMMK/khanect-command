# Code Context

## Files Retrieved
1. `.planning/REQUIREMENTS.md` (lines 1-80) - Phase 11 AUTHUX requirements and public security checklist scope.
2. `docs/implementation/release-gate.md` (lines 1-34) - current release-gate evidence; idempotency checked, auth not checked.
3. `scripts/release-gate-smoke.py` (lines 1-129) - smoke contract; idempotency allows weak auth outcomes.
4. `apps/api/config/settings.py` (lines 1-103) - middleware order, CSRF/session enabled, DRF default permission.
5. `apps/api/config/urls.py` (lines 1-8) - admin and API routing only; no auth/session API routes.
6. `apps/api/core/urls.py` (lines 1-27) - exposed API routes.
7. `apps/api/core/views.py` (lines 1-139) - workspace-scoped API implementation and current permission/filter behavior.
8. `apps/api/core/serializers.py` (lines 1-83) - writable workspace fields for core models.
9. `apps/api/core/models.py` (lines 1-180) - workspace ownership, scoped records, idempotency model.
10. `apps/api/core/middleware.py` (lines 1-35) - idempotency implementation.
11. `apps/api/core/consumers.py` (lines 1-27) - unauthenticated meeting WebSocket subscription.
12. `apps/api/config/asgi.py` (lines 1-21) - WebSocket routing lacks auth middleware stack.
13. `apps/api/core/routing.py` (lines 1-8) - meeting WebSocket URL.
14. `apps/web/src/api.ts` (lines 1-9) - frontend only calls health.
15. `apps/web/src/main.tsx` (lines 1-59) - no auth/workspace UI yet.

## Key Code

### AUTHUX requirements
`.planning/REQUIREMENTS.md` lines 8-13:

```md
- [ ] **AUTHUX-01**: User can sign in, sign out, and see authenticated state in the web app.
- [ ] **AUTHUX-02**: User can create and switch workspaces from the web app.
- [ ] **AUTHUX-03**: API writes created objects under the active authenticated workspace.
- [ ] **AUTHUX-04**: Unauthenticated users cannot access private workspace data.
```

### Current API permissions are read-open
`apps/api/config/settings.py` lines 100-103:

```py
REST_FRAMEWORK = {
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticatedOrReadOnly"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
}
```

`apps/api/core/views.py` lines 45-53:

```py
class WorkspaceScopedViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        qs = super().get_queryset()
        workspace_id = self.request.query_params.get("workspace")
        if workspace_id and hasattr(qs.model, "workspace_id"):
            qs = qs.filter(workspace_id=workspace_id)
        return qs
```

Impact: unauthenticated `GET /api/meetings/`, `/api/context-uploads/`, `/api/artifacts/`, `/api/jobs/`, `/api/workspaces/` can list private data. No owner filter.

### Workspace ownership not enforced
`apps/api/core/views.py` lines 56-67:

```py
class WorkspaceViewSet(viewsets.ModelViewSet):
    queryset = Workspace.objects.order_by("name")
    serializer_class = WorkspaceSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]

    def perform_create(self, serializer):
        owner = self.request.user if self.request.user.is_authenticated else None
        if owner is None:
            from django.contrib.auth import get_user_model

            owner = get_user_model().objects.order_by("id").first()
        serializer.save(owner=owner)
```

Impact: unauth create blocked by permission for POST, but fallback owner is unsafe dead code if permissions change/test bypass. Authenticated users can list all workspaces because queryset lacks `owner=request.user`.

`apps/api/core/serializers.py` lines 24-62: `workspace` remains writable on meeting, transcript, upload, artifact serializers. `perform_create` does not override from active session workspace. Any authenticated user can write object into any known workspace UUID unless object-level permission added.

### Search endpoint leaks by workspace UUID
`apps/api/core/views.py` lines 114-121:

```py
@action(detail=False, methods=["get"])
def search(self, request):
    workspace_id = request.query_params.get("workspace")
    query = request.query_params.get("q", "")
    if not workspace_id or not query:
        return Response({"detail": "workspace and q required"}, status=400)
    workspace = Workspace.objects.get(id=workspace_id)
    return Response({"results": retrieve_context(workspace, query)})
```

Impact: unauthenticated GET accepted by class permission; any workspace UUID can search private chunks.

### WebSocket has no auth or workspace check
`apps/api/config/asgi.py` lines 13-21 uses `URLRouter` directly, no `AuthMiddlewareStack`.
`apps/api/core/consumers.py` lines 9-14 accepts any client for any meeting UUID:

```py
async def connect(self):
    self.meeting_id = self.scope["url_route"]["kwargs"]["meeting_id"]
    self.group_name = f"meeting_{self.meeting_id}"
    await self.channel_layer.group_add(self.group_name, self.channel_name)
    await self.accept()
```

Impact: private meeting live events leak if meeting UUID known.

### CSRF/session present but no auth endpoints
`apps/api/config/settings.py` lines 27-33: `SessionMiddleware`, `CsrfViewMiddleware`, `AuthenticationMiddleware`, then `IdempotencyMiddleware`.
`apps/api/config/urls.py` lines 1-8: only admin and `api/`; no `django.contrib.auth.urls`, DRF auth URLs, `/api/session/`, `/api/login/`, `/api/logout/`, `/api/csrf/`, or current-user endpoint.

Impact: browser session can exist via admin, but app cannot sign in/out or show auth state. CSRF token acquisition path for SPA absent unless relying on admin or custom future endpoint.

### Idempotency is pre-response marker only
`apps/api/core/middleware.py` lines 21-35:

```py
key = request.headers.get("Idempotency-Key")
if request.method not in {"POST", "PUT", "PATCH"} or not key:
    return self.get_response(request)
body_hash = hashlib.sha256(request.body or b"").hexdigest()
existing = IdempotencyKey.objects.filter(key=key).first()
if existing and existing.request_hash != body_hash:
    return JsonResponse({"detail": "Idempotency-Key body mismatch"}, status=409)
if not existing:
    workspace = None
    workspace_id = request.POST.get("workspace") or request.GET.get("workspace")
    if workspace_id:
        workspace = Workspace.objects.filter(id=workspace_id).first()
    IdempotencyKey.objects.create(key=key, request_hash=body_hash, workspace=workspace)
return self.get_response(request)
```

Risks:
- no response replay; duplicate same body runs side effect again.
- JSON body workspace not parsed, so `workspace=None` for most API calls.
- lookup by `key` only ignores workspace uniqueness; cross-workspace key collision possible.
- creates key before auth/validation; failed/403/400 requests poison key.
- no atomic transaction/lock; concurrent duplicates can race.
- nullable `workspace` with `unique_together` allows multiple `(NULL, key)` rows in PostgreSQL, weakening uniqueness.

### Release gate smoke weakly permits auth failures
`scripts/release-gate-smoke.py` lines 24-33 posts unauthenticated workspace create with idempotency key.
Lines 114-118 accept first/second status in `{200, 201, 400, 403}` and only require mismatch `409`.

Impact: current smoke can pass if unauth write is blocked or if duplicate succeeds. It does not prove response replay, no duplicate side effects, workspace scoping, or auth boundary.

## Architecture

Django/DRF API exposes `Workspace`, `Meeting`, `TranscriptSegment`, `UploadedContext`, `GeneratedArtifact`, `JobRun`, and provider health via `DefaultRouter`. Models are workspace-linked, but API scoping is request-query based, not user-session based. `WorkspaceScopedViewSet.get_queryset()` only filters by `?workspace=` when provided and never filters to `request.user` ownership. Serializers keep `workspace` writable, so client controls target workspace on writes.

Auth stack exists at middleware level (`SessionMiddleware`, `CsrfViewMiddleware`, `AuthenticationMiddleware`) but no app login/logout/current-user endpoints exist. Frontend only renders health state. No workspace selector/creation flow exists.

Idempotency middleware runs after auth/CSRF middleware but before DRF view logic. It stores key/hash before response and does not replay response or bind reliably to active workspace/user. Existing release smoke checks only mismatch behavior.

WebSocket routing bypasses HTTP auth middleware (`URLRouter` direct). Meeting consumer accepts any meeting UUID and joins broadcast group. REST snapshot endpoint also uses read-open permission, so reconnect resync can leak private data.

## Validation Contract

### AUTHUX-01: sign in/out/authenticated state
Required acceptance:
- `GET /api/auth/session/` or equivalent returns `{authenticated:false}` for anonymous and `{authenticated:true,user:{id,username|email}}` for logged-in user.
- `POST /api/auth/login/` requires CSRF, rejects bad creds with 400/401, creates session on valid creds.
- `POST /api/auth/logout/` requires CSRF, clears session, subsequent private API returns 401/403.
- Frontend shows signed-out state, login form, signed-in user, logout action.
- Cookies configured sane for deployment: `SESSION_COOKIE_HTTPONLY=True`, `SESSION_COOKIE_SECURE=True` in prod, `SESSION_COOKIE_SAMESITE='Lax'` or stricter; CSRF cookie readable only if SPA needs token.

Security tests:
- anonymous `GET /api/auth/session/` ok, no private data.
- login without CSRF fails under CSRF-enforcing test client.
- login with CSRF + valid creds succeeds.
- logout invalidates session.

### AUTHUX-02: create/switch workspaces
Required acceptance:
- authenticated `GET /api/workspaces/` returns only workspaces owned by `request.user` (or memberships when teams added).
- anonymous `GET /api/workspaces/` returns 401/403, not list.
- authenticated `POST /api/workspaces/` creates owner=`request.user`; owner cannot be supplied/overridden.
- active workspace stored client-side or server-side and sent consistently; switch only to workspace user can access.

Security tests:
- user A cannot list/read user B workspace.
- user A cannot switch active workspace to user B workspace UUID.
- duplicate slug behavior deterministic; global slug uniqueness may leak names. Consider per-owner slug uniqueness or generic error.

### AUTHUX-03: writes under active authenticated workspace
Required acceptance:
- `workspace` field not client-writable for create endpoints, or validated against active workspace membership.
- create meeting/transcript/context/artifact derives workspace from active authenticated workspace.
- related FK consistency enforced: transcript `meeting.workspace == active_workspace`; artifact `meeting.workspace == active_workspace`; upload chunks use upload workspace.
- write endpoints require auth and CSRF for session auth.

Security tests:
- user A POST meeting with user B workspace rejected 403/404 or ignored and saved under user A active workspace.
- user A POST transcript to own workspace but user B meeting rejected.
- user A POST artifact for user B meeting rejected.
- anonymous POST private endpoints returns 401/403.

### AUTHUX-04: unauth users cannot access private workspace data
Required acceptance:
- anonymous cannot `GET/list/retrieve/search/snapshot/jobs/artifacts/uploads/transcripts/workspaces` except `/api/health/` and explicit public endpoints.
- object queries always scoped to request user workspace ownership/membership.
- WebSocket requires authenticated session and verifies meeting workspace access before accept.
- reconnect snapshot endpoint shares same access check.

Security tests:
- anonymous GET each private list endpoint => 401/403.
- anonymous GET detail by UUID => 401/403.
- authenticated user A GET user B object detail/list with query => 404/403 and no data.
- anonymous or unauthorized WebSocket connect to `/ws/meetings/<uuid>/` closes/rejects.

### Idempotency contract for Phase 11
Required acceptance:
- idempotency key scope includes authenticated user + active workspace + method + path, not global key only.
- first successful mutating request stores response status/body after commit.
- same key + same scope + same body replays same response and creates no duplicate side effect.
- same key + same scope + different body returns 409.
- same key in different workspace/user is independent.
- failed auth/CSRF requests should not poison key; decide whether validation failures are cached. Document.
- concurrent duplicates serialize with DB constraint/lock.

Security tests:
- duplicate workspace/meeting create same id count unchanged.
- same key/body by user A and user B does not collide.
- same key/body in workspace A and B independent.
- unauthorized POST with key then authorized POST same key not blocked unless intentionally cached by same scope.

## Security Risks

1. Critical: private data readable anonymously. `IsAuthenticatedOrReadOnly` plus unscoped querysets expose workspace data across REST endpoints.
2. Critical: cross-workspace leakage for authenticated users. No owner/membership filters; `?workspace=` trusts caller.
3. Critical: writes can target arbitrary workspace UUID. Serializers expose `workspace`; `perform_create` does not enforce active workspace ownership.
4. Critical: WebSocket accepts anonymous clients and broadcasts meeting events by UUID.
5. High: context search leaks chunks by workspace UUID and lacks auth/ownership check.
6. High: snapshot endpoint leaks meeting, segments, artifacts, events if meeting UUID known.
7. High: no app auth endpoints/UI. AUTHUX-01 cannot pass with current frontend/API.
8. High: CSRF contract incomplete for SPA. Middleware exists, but no CSRF token/session auth flow documented or tested.
9. Medium: idempotency middleware does not prevent duplicate side effects; release smoke can pass despite duplicates.
10. Medium: idempotency key global lookup can create cross-user/workspace denial or mismatch collision.
11. Medium: nullable workspace unique constraint weak in PostgreSQL for idempotency records.
12. Medium: release gate evidence predates AUTHUX scope; smoke tests do not validate unauth access/workspace leakage.

## Start Here

Open `apps/api/core/views.py` first. It contains permission classes, querysets, create hooks, search/snapshot actions where most AUTHUX-02..04 security fixes must start. Then open `apps/api/core/serializers.py` to remove/validate writable `workspace`, and `apps/api/core/middleware.py` for idempotency scoping/replay.
