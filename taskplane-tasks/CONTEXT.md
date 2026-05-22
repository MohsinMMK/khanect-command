# General — Context

**Last Updated:** 2026-05-22
**Status:** Active
**Next Task ID:** TP-028

---

## Current State

This is the default task area for Khanect Command. Tasks that don't belong
to a specific domain area are created here.

Taskplane is configured and ready for task execution. Use `/orch all` for
dependency-aware batch execution, or `/orch <path/to/PROMPT.md>` for a single task.
If the orchestrator does not honor `taskplane-tasks/dependencies.json`, run dependent
chains explicitly in order.

---

## Key Files

| Category | Path |
|----------|------|
| Tasks | `taskplane-tasks/` |
| Config | `.pi/taskplane-config.json` |

---

## Technical Debt / Future Work

_Items discovered during task execution are logged here by agents._

## Staged Reliability Task Chain

- `TP-024` — outbox replay and WebSocket reconnect resync.
- `TP-025` — idempotency coverage for core write paths.
- `TP-026` — provider health/circuit integration across real providers.
- `TP-027` — Celery queue routing and dead-letter hardening.

Run with `/orch all`, or execute serially if dependency parsing fails.
