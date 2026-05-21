# General — Context

**Last Updated:** 2026-05-21
**Status:** Active
**Next Task ID:** TP-023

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
