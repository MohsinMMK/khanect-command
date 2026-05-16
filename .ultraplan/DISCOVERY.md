# UltraPlan Discovery: Khanect Command Robustness Audit

## Idea

Understand the existing `D:/Khanect Command` codebase and identify what improvements are needed, what needs completion, which features should be added, and what must be made robust for the CPU-only real-time AI meeting assistant MVP.

## Operating Constraints From AGENTS.md

- Data first. Events second. AI third. UI always honest.
- CPU-only Hostinger VPS target with 2 vCPU and 8GB RAM.
- Near-realtime transcription means 5-10 second chunks, not sub-second streaming.
- Heavy AI work must run asynchronously through Celery.
- Reliability primitives are first-class: transactional outbox, idempotency, dead-letter states, provider health, circuit breakers, WebSocket resync from REST snapshots, raw audio storage before STT, and backup/restore testing.

## Phase 1 Notes

This discovery pass is codebase-first. Formal 40-70 question discovery is deferred unless the user chooses to continue into the full UltraPlan pipeline after the audit summary.

## Codebase Understanding Summary

- The current codebase has a validated Phase 12 meeting dashboard slice.
- The next planned phase in `.planning/STATE.md` and `.planning/ROADMAP.md` is Phase 13: real CPU provider integrations.
- The highest-priority completion gap is replacing placeholder provider classes with bounded, observable provider jobs.
- The highest-priority robustness gap is durable realtime delivery: Redis channel layer plus an outbox dispatcher instead of the current local in-process bridge.
- The highest-priority product gap is audio-to-transcript plus transcript-to-decisions/actions/summaries.

See `.ultraplan/CODEBASE-AUDIT.md` for the full improvement list.
