# Phase B Plan: Cross-Meeting Semantic Search + Action Item Status Tracking

## 1) Backend API / schema changes

### `apps/api/core/models.py`
- Keep `UploadedContext` + `ContextChunk` reuse.
- Extend `ContextChunk` (minimal, no new app) with source-tracking fields for cross-meeting corpus:
  - `meeting` (`ForeignKey` to `Meeting`, nullable)
  - `source_type` (`uploaded_context|transcript_segment|decision|action_item`)
  - `source_id` (`UUIDField`, nullable)
  - keep existing `upload` FK for compatibility with current context-upload flow
- Optional optional improvement: add DB index on `(workspace, source_type, meeting, created_at)` for scoped ranking.

### `apps/api/core/services.py`
- Add shared helper `index_memory_source(workspace, *, source_type, source_id, meeting, title, text)` to normalize indexing text and generate embedding.
- Add helper `build_memory_explain(...)` for returned `explain` payload.
- Update `ingest_context()` to write `ContextChunk` rows with `source_type="uploaded_context"` and `source_id=upload.id`.
- Add indexing hooks in:
  - `create_transcript_segment()`
  - `create_meeting_decision()`
  - `create_action_item()`
- Add `complete_action_item(action_item_id, *, status, completion_notes)` helper.

### `apps/api/core/views.py`
- Extend `UploadedContextViewSet.search` contract from local-only/meeting-only to workspace-wide retrieval across indexed corpus.
  - Use active workspace default; optional `workspace` param validated via `get_owned_workspace_or_404`.
- Add scoped result fields: `title`, `source_type`, `meeting_id`, `score`, `distance`, `explain`.
- Keep `WorkspaceScopedViewSet` semantics.
- Keep `ActionItemViewSet` in workspace scope.
- Add action item completion route:
  - `POST /api/action-items/<uuid:pk>/complete/`
  - body: `{ "status": "done"|"in_progress"|"blocked"|"canceled"|"open", "completion_notes": "..." }`
  - only allow explicit status transition from manual endpoint
- Keep create semantics for action items (`title` + optional fields) intact.

### `apps/api/core/serializers.py`
- Add serializer for search result items (`CrossMeetingSearchResult`) or inline dict response in view.
- For action completion, allow output field `completion_notes` via serialized payload path `metadata.completion_notes`.

### `apps/api/core/urls.py`
- No new router required if using `UploadedContextViewSet.search` + action route on `ActionItemViewSet`.
- Verify URL set already includes both viewsets.

### `apps/api/config/settings.py`
- No new setting required unless query caps/limits are to be env-driven (e.g., `MEMORY_SEARCH_LIMIT`).

## 2) Data model/source objects to index

- **Indexed source corpus** (full workspace):
  - `UploadedContext` chunks (`ContextChunk.text` from upload).
  - `TranscriptSegment.text`.
  - `MeetingDecision.title`, `MeetingDecision.description`.
  - `ActionItem.title`, `ActionItem.description`.
- Optional optional exclusion from indexing:
  - no research results, commands, summaries, artifacts to keep Phase B minimal.
- **Index object shape** (single vector store): existing `ContextChunk` rows now carry `source_type/source_id/meeting`.
- **Dedupe policy**: none (explicitly disabled).
- **Explainability payload** returned per hit: source summary, matched terms/regex tokens, method (`vector|keyword_fallback`).

## 3) On-save hooks

- `ingest_context(upload)`:
  - delete existing chunks for upload
  - chunk upload text and index with `source_type=uploaded_context`.
- `create_transcript_segment()`:
  - after create, call indexer for new `TranscriptSegment` segment text.
- `create_meeting_decision()`:
  - after create, call indexer for decision text.
- `create_action_item()`:
  - after create, call indexer for action title/description.
- On failed/in-flight operations:
  - keep indexing inside DB transaction and allow idempotent retries.
- Completion event/update path for action item:
  - set `status` and add `metadata["completion_notes"]`.
  - emit outbox event `action_item.completed`.

## 4) Query endpoint contract

### Endpoint
- **`GET /api/context-uploads/search/`** (reused to preserve existing contract style)

### Inputs
- `q` (required, min 2 chars)
- `limit` (optional, default 5, max 30)
- `workspace` (optional): workspace id; if omitted, use active workspace
- `source_types` (optional CSV): `uploaded_context,transcript_segment,decision,action_item`
- `meeting_id` (optional): narrow to one meeting when used by dashboard flows

### Output
```json
{
  "query": "cpu budget",
  "results": [
    {
      "id": "uuid",
      "source_type": "transcript_segment",
      "source_id": "uuid",
      "meeting_id": "uuid",
      "meeting_title": "Product sync",
      "title": "Transcript segment",
      "snippet": "...CPU-only architecture tradeoffs...",
      "score": 0.91,
      "distance": 0.09,
      "method": "vector",
      "explain": {
        "query_tokens": ["cpu","budget"],
        "matched_fields": ["text"],
        "reason": "Cosine distance on workspace corpus vectors",
        "provider_status": "embedding_ok"
      },
      "metadata": {
        "speaker": "Ada",
        "status": "open",
        "created_at": "..."
      }
    }
  ]
}
```
- Sorting: `distance`/`score` first, then most recent.
- Primary ranking: vector via pgvector when embedding available.
- Fallback ranking: local keyword scoring for non-embedded rows.

### Query behavior
- Cross-meeting by default within active workspace.
- Respect workspace isolation strict deny: no cross-workspace rows.
- Include both current meeting and previous meetings for reuse.

## 5) Workspace membership checks

- Use existing helpers:
  - `require_active_workspace()` + `get_owned_workspace_or_404(request, workspace_id)`
- `search`:
  - if `workspace` query param present, require ownership.
  - if absent, require active workspace and workspace membership from session.
- Source hydration:
  - when attaching `meeting_title`, `ActionItem`/`Decision`/`Segment` metadata, filter by workspace.
- `ActionItem.complete`:
  - enforce same workspace + meeting ownership from object
  - return `404`/`403` when workspace mismatch.
- Keep default DRF `WorkspaceScopedViewSet` query filtering unchanged for snapshot/list endpoints.

## 6) Frontend global top bar UX flow

### Files
- `apps/web/src/main.tsx`
- `apps/web/src/api.ts`
- `apps/web/src/components/MeetingMemorySearch.tsx` (keep as-is for in-meeting snapshot search)
- `apps/web/src/components/MeetingMemorySearch.test.tsx` (adjust label text if needed)

### Changes
- Add new global search modal/panel launched from top-bar Search button.
- Input in header (or search dialog) sends queries to `/context-uploads/search/`.
- Render results grouped by `source_type` and workspace meeting.
- Include score/method chips: `vector`, `keyword_fallback`, `uploaded_context`, `transcript`, `decision`, `action`.
- Add actions:
  - open meeting from result (set `selectedMeetingId`, navigate to Meetings tab)
  - action-item result quick complete:
    - minimal inline action for manual complete (`done`)
    - optional completion notes field in same modal (POST `/api/action-items/<id>/complete/`)
- Preserve existing meeting dashboard local search as-is with updated helper text (“Searches current meeting snapshot”).

## 7) Tests

### Backend
- `apps/api/core/tests/test_auth_workspace.py`
  - search endpoint blocks anonymous/other workspace
  - cross-workspace `workspace` param rejects with 404
- `apps/api/core/tests/test_meeting_intelligence_structures.py`
  - replace “patch not enabled” expectation:
    - assert list create and completion flow (`/action-items/:id/complete/`) is accepted
  - add workspace guard on complete endpoint
- `apps/api/core/tests/test_prd_gap_completion.py`
  - add regression for `retrieve_context` returning mixed-source results and `method=vector`
  - add fallback ranking assertions when embeddings unavailable

### Frontend
- `apps/web/src/components/MeetingDashboard.test.tsx`
  - keep existing; add regression if action completion flow triggers refresh on result action (or separate component test for top-bar flow)
- `apps/web/src/components/MeetingMemorySearch.test.tsx`
  - no functional change required; add expectation around “Current snapshot only” to keep scope boundary clear.
- New file (recommended): `apps/web/src/components/GlobalMemorySearch.test.tsx`
  - open from top bar
  - query returns ranked mock payload
  - click action to open meeting / complete action item with notes

### Acceptance test cases
- Cross-meeting query returns rows from ≥2 meetings in same workspace.
- Same keyword in different workspace returns zero rows.
- Action item completion sets status and stores notes without changing workspace-scoped event stream.

## 8) Validation and pass/fail criteria

### Backend checks
- `cd apps/api && uv run --extra dev --python 3.12 python manage.py makemigrations --check --dry-run` pass
- `cd apps/api && uv run --extra dev --python 3.12 python manage.py migrate --noinput`
- `cd apps/api && uv run --extra dev --python 3.12 pytest -q core/tests/test_auth_workspace.py core/tests/test_meeting_intelligence_structures.py core/tests/test_prd_gap_completion.py`

### API contract checks
- Auth user with workspace A: `GET /api/context-uploads/search/?q=alpha&workspace=<A>` returns source_type/method/score fields.
- Same user with workspace B id in query: `404`.
- Anonymous: `401/403`.
- Cross-workspace action complete: `404`.

### Frontend checks
- `cd apps/web && npm run test`
- `cd apps/web && npm run build`
- Manual smoke:
  - create 2 meetings in same workspace with segments/decisions/actions
  - run global top-bar search and open returned result
  - complete action with notes -> status updates to `done`, notes visible in detail payload

### CI gates
- API Regression: pass
- Web Canvas Smoke: pass

### Hard constraints
- Preserve `WorkspaceScopedViewSet` pattern and workspace isolation.
- Keep Caddy `/api/status*` behavior unchanged.
- Keep action model minimal: title/status only required on create, completion notes captured via explicit complete path.
- No cross-source dedupe; one row per source instance per chunk.
