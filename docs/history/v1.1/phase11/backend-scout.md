# Code Context

## Files Retrieved
1. `.planning/REQUIREMENTS.md` (lines 1-68) - Phase 11 AUTHUX requirements: sign in/out/state, create/switch workspace, active workspace writes, private data lockout.
2. `apps/api/config/settings.py` (lines 14-36, 100-103) - installed auth/session apps, middleware order, DRF default permission.
3. `apps/api/config/urls.py` (lines 1-7) - root routes: admin + `api/` include only.
4. `apps/api/config/asgi.py` (lines 1-17) - WebSocket routing lacks auth middleware.
5. `apps/api/core/models.py` (lines 20-63, 64-112, 114-155) - `Workspace(owner)`, workspace-scoped domain models, idempotency/outbox/job models.
6. `apps/api/core/serializers.py` (lines 18-78) - serializers expose `workspace` as client-writable field on scoped resources.
7. `apps/api/core/views.py` (lines 27-139) - current API permissions, query-param workspace filtering, create hooks, snapshot/search paths.
8. `apps/api/core/urls.py` (lines 1-27) - DRF router endpoints.
9. `apps/api/core/middleware.py` (lines 11-35) - idempotency uses request `workspace`, not authenticated active workspace.
10. `apps/api/core/services.py` (lines 13-96) - service layer persists passed workspace and emits outbox events.
11. `apps/api/core/consumers.py` (lines 9-29) - meeting WebSocket accepts by meeting id without auth/workspace check.
12. `apps/api/pyproject.toml` (lines 7-24, 30-32) - dependencies: Django/DRF/Channels, pytest; no CORS/JWT package.
13. `infra/docker/compose.local.yml` (lines 36-70) - local API on `:8000`, web on `:5173`; cross-origin frontend likely.
14. `infra/docker/compose.prod.yml` (lines 36-67, 84-96) - API/web bound localhost for prod compose.

## Key Code

Requirements target:

```md
.planning/REQUIREMENTS.md:8-14
- AUTHUX-01: User can sign in, sign out, and see authenticated state in web app.
- AUTHUX-02: User can create and switch workspaces from web app.
- AUTHUX-03: API writes created objects under active authenticated workspace.
- AUTHUX-04: Unauthenticated users cannot access private workspace data.
```

Auth/session stack exists, but DRF default still allows anonymous reads:

```py
apps/api/config/settings.py:14-24
INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
...
    "rest_framework",
    "channels",
    "core",
]

apps/api/config/settings.py:26-35
MIDDLEWARE = [
    ...
    "django.contrib.sessions.middleware.SessionMiddleware",
    ...
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "core.middleware.IdempotencyMiddleware",
]

apps/api/config/settings.py:100-103
REST_FRAMEWORK = {
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticatedOrReadOnly"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
}
```

Workspace model is owner-only. No membership or active workspace model:

```py
apps/api/core/models.py:20-26
class Workspace(TimestampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=160)
    slug = models.SlugField(max_length=180, unique=True)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="workspaces")
```

Current scoping is query param only; no user ownership filter, no default active workspace:

```py
apps/api/core/views.py:45-53
class WorkspaceScopedViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        qs = super().get_queryset()
        workspace_id = self.request.query_params.get("workspace")
        if workspace_id and hasattr(qs.model, "workspace_id"):
            qs = qs.filter(workspace_id=workspace_id)
        return qs
```

Anonymous workspace creation fallback assigns first user owner. Bad for AUTHUX-03/04:

```py
apps/api/core/views.py:56-67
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

Client controls workspace on creates today:

```py
apps/api/core/serializers.py:25-30
class MeetingSerializer(serializers.ModelSerializer):
    class Meta:
        model = Meeting
        fields = ["id", "workspace", "title", "status", "started_at", "ended_at", "created_at", "updated_at"]
        read_only_fields = ["id", "started_at", "ended_at", "created_at", "updated_at"]
```

```py
apps/api/core/serializers.py:32-49
class TranscriptSegmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = TranscriptSegment
        fields = ["id", "workspace", "meeting", ...]
        read_only_fields = ["id", "revision", "created_at"]
```

Create paths trust serializer data:

```py
apps/api/core/views.py:98-103
class TranscriptSegmentViewSet(WorkspaceScopedViewSet):
    queryset = TranscriptSegment.objects.select_related("workspace", "meeting").order_by("start_ms", "created_at")
    serializer_class = TranscriptSegmentSerializer

    def perform_create(self, serializer):
        create_transcript_segment(**serializer.validated_data)
```

```py
apps/api/core/views.py:106-112
class UploadedContextViewSet(WorkspaceScopedViewSet):
    ...
    def perform_create(self, serializer):
        upload = serializer.save(status="queued")
        ingest_context(upload)
```

```py
apps/api/core/views.py:124-130
class GeneratedArtifactViewSet(WorkspaceScopedViewSet):
    ...
    def perform_create(self, serializer):
        artifact = serializer.save(status="queued")
        request_artifact(artifact)
```

Snapshot/search can leak data if meeting/workspace id known:

```py
apps/api/core/views.py:83-96
    def snapshot(self, _request, pk=None):
        meeting = self.get_object()
        segments = TranscriptSegment.objects.filter(meeting=meeting)...
        artifacts = GeneratedArtifact.objects.filter(meeting=meeting)...
        events = OutboxEvent.objects.filter(aggregate_type="meeting", aggregate_id=str(meeting.id))...
```

```py
apps/api/core/views.py:115-122
    def search(self, request):
        workspace_id = request.query_params.get("workspace")
        query = request.query_params.get("q", "")
        if not workspace_id or not query:
            return Response({"detail": "workspace and q required"}, status=400)
        workspace = Workspace.objects.get(id=workspace_id)
        return Response({"results": retrieve_context(workspace, query)})
```

WebSocket has no auth wrapper/check:

```py
apps/api/config/asgi.py:13-17
application = ProtocolTypeRouter(
    {
        "http": django_asgi_app,
        "websocket": URLRouter(websocket_urlpatterns),
    }
)
```

```py
apps/api/core/consumers.py:10-15
    async def connect(self):
        self.meeting_id = self.scope["url_route"]["kwargs"]["meeting_id"]
        self.group_name = f"meeting_{self.meeting_id}"
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()
```

Routes needing auth UX additions:

```py
apps/api/core/urls.py:17-23
router.register("workspaces", WorkspaceViewSet)
router.register("meetings", MeetingViewSet)
router.register("transcript-segments", TranscriptSegmentViewSet)
router.register("context-uploads", UploadedContextViewSet)
router.register("artifacts", GeneratedArtifactViewSet)
router.register("jobs", JobRunViewSet)
router.register("provider-health", ProviderHealthViewSet)
```

## Architecture

- Django + DRF + session middleware already present. No custom user model. Built-in `User` usable.
- `Workspace` owns all private data directly or through `Meeting`. Current authorization model should likely be owner-only for v1.1 unless teams/membership planned.
- All private resources already carry `workspace` FK: `Meeting`, `TranscriptSegment`, `UploadedContext`, `ContextChunk`, `AudioChunk`, `GeneratedArtifact`, `JobRun`, `OutboxEvent`, `IdempotencyKey`.
- Current data flow: DRF serializer accepts `workspace` from request body/query -> view `perform_create` saves object or service uses passed data -> services emit outbox with object workspace.
- Current listing flow: `WorkspaceScopedViewSet.get_queryset()` returns all rows unless `?workspace=<id>` supplied; with supplied id, no ownership check.
- Current frontend likely calls API from `localhost:5173` to `localhost:8000`; no `django-cors-headers` package. Session auth may need CSRF endpoint + trusted origins + CORS credentials if cross-origin fetch used.

## Likely Changes For AUTHUX-01..04

1. Add auth endpoints in `apps/api/core/views.py` + `core/urls.py`:
   - `GET /api/auth/me/` returns authenticated state, user info, accessible workspaces, active workspace hint.
   - `POST /api/auth/login/` uses Django `authenticate()` + `login()`.
   - `POST /api/auth/logout/` uses Django `logout()`.
   - Optional `GET /api/auth/csrf/` calls `get_token()` for browser login POST.
2. Tighten DRF permissions in `apps/api/config/settings.py`:
   - Change default to `IsAuthenticated` or set per-view.
   - Keep `health` `AllowAny`.
   - Decide `ProviderHealth`: private/admin? For AUTHUX-04, do not leave broad anonymous read unless explicitly public status.
3. Add owner-scoped queryset helpers in `apps/api/core/views.py`:
   - `WorkspaceViewSet.get_queryset()` => `Workspace.objects.filter(owner=request.user)`.
   - `WorkspaceScopedViewSet.get_queryset()` => filter `workspace__owner=request.user`; for `Workspace` itself use owner.
   - Anonymous should get `.none()` or 401 via permissions.
4. Active workspace write strategy:
   - Prefer request header `X-Workspace-Id` or session key `active_workspace_id`; body `workspace` becomes read-only/ignored.
   - Validate active workspace belongs to `request.user`.
   - In `perform_create`, save `workspace=active_workspace`; for transcript/artifact, also ensure `meeting.workspace_id == active_workspace.id`.
   - `UploadedContext.search` should use active workspace or ownership-checked `workspace_id`.
5. Serializers:
   - Make `workspace` read-only for `MeetingSerializer`, `TranscriptSegmentSerializer`, `UploadedContextSerializer`, `GeneratedArtifactSerializer`, maybe `JobRunSerializer` already read-only.
   - For output, keep `workspace` id.
6. Workspace create/switch:
   - `WorkspaceViewSet.perform_create()` must require auth and `serializer.save(owner=request.user)`; remove first-user fallback.
   - Add `@action(detail=True, methods=["post"]) switch` to persist active workspace in session, or rely fully on header/localStorage and validate each request.
7. Idempotency middleware:
   - `apps/api/core/middleware.py` runs after auth middleware, so can use `request.user`.
   - Scope lookup by active/owned workspace + key, not global `key` only.
   - JSON requests are not in `request.POST`; current workspace extraction misses JSON body. Header/session active workspace avoids body parse.
8. WebSocket private data:
   - Wrap websocket in `AuthMiddlewareStack` in `apps/api/config/asgi.py`.
   - In `MeetingConsumer.connect`, reject anonymous and reject meeting not owned by `scope["user"]` via async DB lookup before `accept()`.

## Constraints / Risks

- No tests exist under `apps/api` (`find *test*` returned none). Add API auth/workspace tests first or with change.
- `IsAuthenticatedOrReadOnly` currently violates AUTHUX-04: anonymous can list/read private data.
- `WorkspaceScopedViewSet.get_queryset()` without `?workspace` leaks all rows to any reader.
- `WorkspaceViewSet.perform_create()` anonymous fallback can attach attacker-created workspace to first user.
- `UploadedContext.search` and `Meeting.snapshot` bypass workspace ownership checks if parent object queryset remains unscoped.
- Serializer-level workspace writes allow cross-workspace object creation/mismatched meeting/workspace unless validated.
- Sessions + Vite cross-origin may fail without CORS and CSRF config. Need decide: same-origin proxy, `django-cors-headers`, or token auth. Current deps contain no CORS/JWT package.
- WebSocket currently public by meeting UUID.

## Validation Commands

From repo root:

```bash
cd apps/api && python manage.py check
cd apps/api && python manage.py makemigrations --check --dry-run
cd apps/api && pytest
```

With local compose running:

```bash
docker compose -f infra/docker/compose.local.yml up -d db redis api worker web
docker compose -f infra/docker/compose.local.yml exec api python manage.py migrate
docker compose -f infra/docker/compose.local.yml exec api python manage.py check
docker compose -f infra/docker/compose.local.yml exec api pytest
curl -i http://localhost:8000/api/health/
curl -i http://localhost:8000/api/workspaces/   # should be 401/403 after AUTHUX-04
```

Manual acceptance checks:

- Anonymous `GET /api/workspaces/`, `/api/meetings/`, `/api/context-uploads/`, `/api/jobs/` denied.
- Auth user sees only own workspaces and own workspace resources.
- Create meeting/context/transcript/artifact without body `workspace`; server writes active workspace.
- Cross-workspace `meeting` id in transcript/artifact create rejected.
- Logout clears session; `GET /api/auth/me/` reports unauthenticated.
- WebSocket to another user meeting closes/rejects before `accept()`.

## Start Here

Open `apps/api/core/views.py` first. It contains permission classes, workspace query scoping, create hooks, snapshot/search leak paths, and likely auth endpoint additions.
