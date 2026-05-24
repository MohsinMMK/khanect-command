# Implementation Plan

## Goal
Add workspace-wide top-bar memory search and action-item completion flow in web app, without changing existing in-meeting `MeetingMemorySearch` behavior.

## Tasks
1. **Add Phase B API types and client helpers**
   - File: `apps/web/src/api.ts`
   - Changes:
     - Add `WorkspaceSearchResult` and `WorkspaceSearchResponse` types matching backend `/api/context-uploads/search/` payload.
     - Add helper for `metadata.completion_notes` on `ActionItem` reads if frontend needs typed access.
     - Add `searchWorkspaceMemory(params)` for `GET /api/context-uploads/search/` with `q`, `limit`, optional `source_types`, optional `meeting_id`.
     - Add `completeActionItem(actionItemId, payload)` for `POST /api/action-items/<id>/complete/`.
   - Acceptance: typecheck passes; caller can import both functions without changing existing meeting snapshot code.

2. **Extract global search UI into focused component**
   - New File: `apps/web/src/components/GlobalMemorySearch.tsx`
   - Changes:
     - Build self-contained dialog/panel component for workspace-wide search.
     - Props should stay minimal and app-owned, e.g. `open`, `onOpenChange`, `workspaceReady`, `onOpenMeeting`, optional `selectedMeetingId`.
     - Internally manage query text, loading, error, results, completion-notes draft, and submit state.
     - Call `searchWorkspaceMemory()` only when user enters query; keep result list grouped or labeled by `source_type` and `meeting_title`.
     - Show honest empty/loading/error states.
     - For `action_item` results, add quick complete action using `completeActionItem(..., { status: 'done', completion_notes })`.
     - After completion, update local result row status/notes immediately and optionally surface callback for meeting refresh if current selected meeting matches result meeting.
   - Acceptance: component can open from top bar, render cross-meeting results, and complete action-item result without touching `MeetingMemorySearch`.

3. **Wire global search into app shell top bar**
   - File: `apps/web/src/main.tsx`
   - Changes:
     - Import new `GlobalMemorySearch` component.
     - Add top-level state for global search dialog open/close separate from existing command palette (`commandOpen`).
     - Change top-bar `Search` button to open global memory search, not command palette.
     - Keep command palette available via keyboard shortcut/current state if already used elsewhere; do not remove `CommandDialog` unless code confirms no remaining trigger.
     - Pass callback from app shell to open result meeting by setting `selectedMeetingId` and `goTo('meetings')`.
     - If current workspace not ready, keep search disabled or show setup guidance in dialog.
   - Acceptance: clicking top-bar `Search` opens workspace search UX and selecting result navigates to matching meeting.

4. **Preserve current in-meeting memory search boundary**
   - File: `apps/web/src/components/MeetingMemorySearch.tsx`
   - Changes:
     - Do not change search behavior or props.
     - Only adjust copy if needed to reinforce “Current snapshot only” boundary versus new global search.
   - Acceptance: existing dashboard tab still performs frontend-only current-meeting search; no API calls added there.

5. **Add focused frontend tests for global search flow**
   - New File: `apps/web/src/components/GlobalMemorySearch.test.tsx`
   - Changes:
     - Mock `searchWorkspaceMemory` and `completeActionItem` from `apps/web/src/api.ts`.
     - Cover: open dialog, run query, render mixed-source results, open meeting callback, complete action item with notes, update status after completion, honest empty state.
   - Acceptance: tests verify top-bar search behavior independent from `MeetingDashboard`.

6. **Update existing shell/dashboard tests only where integration changed**
   - File: `apps/web/src/components/MeetingDashboard.test.tsx`
   - Changes:
     - No behavior rewrite expected.
     - Only update if shared mocks/types from `api.ts` additions require it.
   - Acceptance: existing `MeetingDashboard` tests still pass unchanged or with minimal mock additions.

7. **Keep regression coverage for local meeting search**
   - File: `apps/web/src/components/MeetingMemorySearch.test.tsx`
   - Changes:
     - Keep assertions around `Current snapshot only` and local search label.
     - Add assertion only if copy changes slightly.
   - Acceptance: test confirms global search did not replace or broaden local meeting search.

## Files to Modify
- `apps/web/src/main.tsx` - open new global search from top bar; navigate to meeting from result.
- `apps/web/src/api.ts` - add search result types and client helpers for workspace search + action completion.
- `apps/web/src/components/MeetingMemorySearch.tsx` - preserve behavior; optional boundary copy tweak only.
- `apps/web/src/components/MeetingDashboard.test.tsx` - minimal mock/test updates if new API exports affect module mock.
- `apps/web/src/components/MeetingMemorySearch.test.tsx` - preserve regression around current-snapshot-only behavior.

## New Files
- `apps/web/src/components/GlobalMemorySearch.tsx` - focused workspace-wide search + action completion UI.
- `apps/web/src/components/GlobalMemorySearch.test.tsx` - focused tests for top-bar search and action completion flow.

## Dependencies
- Task 1 before Tasks 2 and 3.
- Task 2 before Task 3 because app shell should mount focused component, not inline duplicate logic.
- Task 3 before final test updates so navigation wiring is testable.
- Task 4 can happen alongside Task 2 but must finish before regression tests.
- Tasks 5–7 after implementation.

## Risks
- `main.tsx` already uses `Search` button for command palette; changing trigger must not orphan `CommandDialog` keyboard flow.
- Action completion from global results can stale current meeting UI unless app shell explicitly navigates or refreshes when result meeting is active.
- Backend result payload includes mixed `metadata` by source type; component should render defensively and avoid over-typing optional fields.
- If backend requires minimum query length or returns validation errors, component must show honest error/empty states instead of silent failure.
- Preserve current `MeetingMemorySearch` exactly; avoid refactoring shared helpers there unless needed for copy-only change.
