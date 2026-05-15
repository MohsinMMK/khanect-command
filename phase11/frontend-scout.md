# Code Context

## Files Retrieved
1. `.planning/REQUIREMENTS.md` (lines 1-63) - Phase 11 AUTHUX requirements.
2. `apps/web/src/api.ts` (lines 1-10) - only current frontend API wrapper.
3. `apps/web/src/main.tsx` (lines 1-59) - whole current React app; single component, health-only state.
4. `apps/web/src/styles.css` (lines 1-127) - current plain CSS shell/card/panel patterns.
5. `apps/web/package.json` (lines 1-20) - web scripts/deps; no router/query/auth libs.
6. `apps/web/vite.config.ts` (lines 1-16) - dev proxy for `/api` and `/ws`.
7. `apps/api/core/views.py` (lines 24-139) - health, workspace, meeting, scoped viewsets; auth gap visible.
8. `apps/api/core/serializers.py` (lines 18-69) - workspace/meeting/job serializer fields.
9. `apps/api/core/models.py` (lines 20-125) - workspace owner model and workspace FK pattern.
10. `apps/api/core/urls.py` (lines 16-28) - DRF router paths.
11. `apps/api/config/settings.py` (lines 24-33, 101-104) - session/csrf/auth middleware and DRF permission default.
12. `infra/docker/compose.local.yml` (lines 1-111) - local services and exposed ports.

## Key Code

### Requirements
`.planning/REQUIREMENTS.md` Phase 11:
- `AUTHUX-01`: sign in, sign out, see authenticated state.
- `AUTHUX-02`: create/switch workspaces.
- `AUTHUX-03`: API writes created objects under active authenticated workspace.
- `AUTHUX-04`: unauth users cannot access private workspace data.

### Frontend current shape
`apps/web/src/api.ts`:
```ts
export type Health = {
  service: string;
  status: string;
  dependencies: Record<string, string>;
};

export async function getHealth(): Promise<Health> {
  const response = await fetch('/api/health/');
  if (!response.ok) throw new Error(`Health check failed: ${response.status}`);
  return response.json();
}
```

`apps/web/src/main.tsx`:
- Imports React hooks directly.
- Single `App()` component in entry file.
- Local state only: `health`, `error`.
- `useEffect` calls `getHealth()` once.
- No route, no auth provider, no forms, no persisted state.
- UI pattern: `main.shell`, `.hero`, `.status-pill`, `.grid`, `.card`, `.panel`.

### Backend endpoints exposed now
`apps/api/core/urls.py`:
```py
router.register("workspaces", WorkspaceViewSet)
router.register("meetings", MeetingViewSet)
router.register("transcript-segments", TranscriptSegmentViewSet)
router.register("context-uploads", UploadedContextViewSet)
router.register("artifacts", GeneratedArtifactViewSet)
router.register("jobs", JobRunViewSet)
router.register("provider-health", ProviderHealthViewSet)
```
Paths through root config: `/api/health/`, `/api/workspaces/`, `/api/meetings/`, etc.

### Workspace data model
`apps/api/core/models.py`:
```py
class Workspace(TimestampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=160)
    slug = models.SlugField(max_length=180, unique=True)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="workspaces")
```
Serializer returns `id`, `name`, `slug`, timestamps; not owner.

### Current auth/security gap impacting frontend work
`apps/api/core/views.py`:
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

`WorkspaceViewSet.perform_create()` assigns first user if unauthenticated. Read access remains public via `IsAuthenticatedOrReadOnly`. This fails AUTHUX-03/04. Frontend can build UI, but backend must add real login/session endpoints and owner-scoped queryset before private data is honest.

## Architecture

Frontend is minimal Vite React app. `main.tsx` owns all UI and state. `api.ts` is only HTTP boundary. Vite dev proxy sends `/api` to `http://api:8000` and `/ws` to `ws://api:8000`, so frontend calls should stay relative (`/api/...`) and include credentials if session auth added.

Backend already has Django sessions, CSRF middleware, and DRF. But API has no login/logout/me endpoints in `core.urls.py`. DRF default permission is `IsAuthenticatedOrReadOnly`, meaning unauthenticated GETs allowed. Workspace endpoints exist, but owner scoping missing. Active workspace is currently query/body `workspace`, not authenticated user context.

Likely implementation split:
1. Backend adds auth endpoints (`/api/auth/me/`, `/api/auth/login/`, `/api/auth/logout/`, maybe CSRF helper) or DRF browsable/session login route if acceptable.
2. Backend changes workspace queryset to `owner=request.user`, creation to `owner=request.user`, no fallback first user.
3. Backend scoped viewsets filter by authenticated user's workspaces and require auth for private data.
4. Frontend adds API client helpers with credentials + JSON + CSRF.
5. Frontend adds auth state provider/hook, login/logout form, workspace list/create/switch controls.
6. Active workspace stored in React state and probably `localStorage`, validated against `/api/workspaces/` after login.

## Likely Files To Change

Frontend:
- `apps/web/src/api.ts` - add `User`, `Workspace`, `AuthState` types; request helper; `getMe`, `login`, `logout`, `listWorkspaces`, `createWorkspace`.
- `apps/web/src/main.tsx` - split or extend `App`; auth bootstrap; conditional login vs dashboard; workspace switcher/create form; logout button; active workspace state.
- `apps/web/src/styles.css` - form/button/select/header styles consistent with shell/card/panel.
- Optional new files if keeping `main.tsx` small: `src/auth.tsx`, `src/workspaces.tsx`, `src/types.ts`.

Backend dependencies likely required before frontend can pass:
- `apps/api/core/views.py` - auth endpoints and owner-scoped querysets.
- `apps/api/core/urls.py` - route auth endpoints.
- `apps/api/core/serializers.py` - maybe `UserSerializer`, workspace create fields.
- `apps/api/config/settings.py` - CSRF trusted origins/env for Vite if cross-origin outside proxy.

## Constraints / Risks

- No frontend auth library installed. Prefer plain React state/fetch unless adding deps approved.
- Cookie/session auth needs `credentials: 'include'` on fetch. CSRF needed for POST with Django `CsrfViewMiddleware`.
- Current backend returns public data to unauthenticated GET. UI must not claim private workspace security until backend fixed.
- Workspace `slug` is required by serializer/model. Create UI must collect slug or backend must auto-slug from name.
- No current `/api/auth/*`; frontend endpoint names must match backend implementation.
- If using Vite proxy, same-origin browser path is `localhost:5173` -> proxy -> api, but cookie domain/path/CSRF behavior must be tested.

## Validation Commands

Frontend:
- `cd apps/web && npm install` if deps absent.
- `cd apps/web && npm run build` for TypeScript + Vite build.
- `cd apps/web && npm run dev` for Vite proxy smoke.

Full local stack:
- `docker compose -f infra/docker/compose.local.yml up --build`
- Open `http://localhost:5173`.
- API health: `curl http://localhost:8000/api/health/`

Backend checks after endpoint changes:
- `cd apps/api && python -m pytest` if tests added.
- `cd apps/api && python manage.py check`
- Smoke with authenticated session: login, GET `/api/workspaces/`, POST `/api/workspaces/`, logout, verify GET private endpoint returns 401/403.

## Start Here

Open `apps/web/src/api.ts` first. It is current fetch boundary and best place to define auth/workspace contracts before changing `apps/web/src/main.tsx` UI.

## Supervisor coordination

Not blocked. Backend auth/workspace security gap is key dependency for AUTHUX-03/04.
