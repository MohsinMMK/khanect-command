# Phase 29 QA Notes

Date: 2026-05-19
Task: TP-009

## QA Coverage

- Typed command: backend test `test_canvas_command_creates_bounded_canvas_artifact_job_and_scene` verifies “draw architecture from this discussion” creates `canvas` artifact, bounded `artifact.canvas` job input, ready `CanvasScene`, and `artifact.processing/ready` events.
- Transcript intent: backend test `test_transcript_canvas_command_auto_routes_once_with_strict_source` verifies invoked transcript command routes once and ordinary “We should draw the architecture diagram later” does not auto-route.
- State transitions: web tests verify queued/processing labels, ready direct open, failed destructive alert/no optimistic open, and socket resync for `artifact.processing`.
- Completed open: web test verifies ready canvas artifact calls `onOpenCanvasScene` with generated scene ID.
- Failed surfacing: web tests verify ActivityFeed includes artifact failure error and ArtifactPanel shows failed canvas error.
- Existing flows: full web suite, web build, backend check, and targeted backend tests pass.

## Caveats

- Manual browser screenshot QA not available in this headless worker; automated component/backend coverage validates required flows.
- Live external AI provider not required; canvas generation uses deterministic local bounded scene builder.
