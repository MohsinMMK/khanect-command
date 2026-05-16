# Phase 20: Product Beta UX - Context

**Gathered:** 2026-05-16  
**Status:** Ready for planning  
**Source:** Roadmap + frontend/backend UX files + Phase 19 docs

<domain>
## Phase Boundary

Phase 20 improves beta-facing usability so users can find meeting memory, understand artifacts, use commands, and read honest CPU/degraded-state docs without operator handholding.

No public exposure changes. No VPS mutations. No provider startup. UI must not promise GPU/paid/API latency.

## Requirements

- **BETA-01**: Meeting memory/search UX lets users find transcript segments, decisions, actions, summaries, and artifacts.
- **BETA-02**: Artifact generation UX supports clear preview/download/copy paths for Mermaid, chart JSON, and PPTX outline.
- **BETA-03**: Command UX offers useful examples and status feedback without promising unavailable provider latency.
- **BETA-04**: Operator/user documentation explains CPU-only limits, degraded states, and safe usage.

## Success Criteria

1. Meeting memory/search surfaces transcript, decisions, actions, summaries, and artifacts.
2. Artifact preview/download/copy paths are clear and honest.
3. Command UX explains examples, status, failures, and CPU-only latency constraints.
4. Beta user/operator docs exist and link provider/degraded-state docs.
</domain>

<decisions>
## Current UX Surface

- `MeetingDashboard.tsx` composes transcript, artifacts, commands, status, jobs, decisions/actions/summary.
- `TranscriptPanel.tsx` renders transcript segments.
- `ArtifactPanel.tsx` renders generated artifacts.
- `CommandPanel.tsx` submits manual commands and lists command status.
- `meetingReducer.ts` merges REST snapshots and realtime outbox events.
- Backend snapshot already includes segments, artifacts, jobs, decisions, action items, summary, commands, and events.

## Implementation Bias

- Prefer frontend-only search/filter first using existing snapshot data; avoid backend search complexity unless small API additions are clearly needed.
- Keep tests in Vitest/RTL for frontend flows.
- Keep degraded/provider language honest: async CPU chunks, no sub-second voice-agent promise, Ollama/SearXNG disabled by default unless approved.
- Artifact UX should handle missing binary downloads honestly; copy/preview generated text/JSON where available.
</decisions>

<references>
## Canonical References

- `.planning/ROADMAP.md`
- `.planning/REQUIREMENTS.md`
- `.planning/STATE.md`
- `.planning/codebase/ARCHITECTURE.md`
- `.planning/codebase/STRUCTURE.md`
- `.planning/codebase/CONCERNS.md`
- `docs/operations/demo-readiness.md`
- `docs/operations/provider-operating-limits.md`

## Key Source Files

- `apps/web/src/components/MeetingDashboard.tsx`
- `apps/web/src/components/TranscriptPanel.tsx`
- `apps/web/src/components/ArtifactPanel.tsx`
- `apps/web/src/components/CommandPanel.tsx`
- `apps/web/src/meetingReducer.ts`
- `apps/web/src/api.ts`
- `apps/web/src/components/MeetingDashboard.test.tsx`
- `apps/web/src/components/CommandPanel.test.tsx`
- `apps/api/core/views.py`
- `apps/api/core/serializers.py`
</references>
