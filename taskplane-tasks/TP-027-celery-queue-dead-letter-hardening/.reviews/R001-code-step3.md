# R001 Code Review — Step 3

Verdict: REVISE

## Blockers

1. `start_job(...).job` not checked for skipped/missing result in most tasks. Lines `261`, `381`, `530`, `689`, `844` can set `job=None` for terminal/fresh-running/missing jobs, then code still mutates domain state and calls providers. `run_searxng_search` then crashes at `job.input`; command/summary/artifact/workflow still publish misleading running/ready/failed events. Step plan required every JobRun-backed task branch immediately on `JobStartResult`.

2. Attempt-token guard only wired for STT and direct Ollama. Command, workflow, summary, research, artifact call `succeed_job`/`fail_job` without `expected_attempt` at lines `317`, `333`, `477`, `497`, `512`, `628`, `644`, `667`, `739`, `781`, `810`, `867`, `883`, `905`. Stale old attempts can still overwrite newer running attempt because helper skips mismatch only when token supplied.

3. Transition result ignored before emitting domain/job events. Example `generate_with_ollama` lines `208-214` emits `llm.completed` even if `succeed_job(... expected_attempt=attempt)` no-ops from attempt mismatch/terminal and returns stale `job`. STT also emits `audio_chunk.transcribed` after possible no-op. Plan note explicitly required gating task-level `emit_event` on transition result to avoid misleading duplicate/stale events.

4. Existing tests broken by helper API change. `apps/api/core/tests/test_provider_foundation.py:99-120` and `test_structured_logging.py:63-78` still treat `start_job`, `succeed_job`, `fail_job` return values as `JobRun`, but they now return result dataclasses. Step 3 source change should update affected existing tests or add compatibility before Step 4.

## Notes

- `ACTIVE_STATUSES` unused in `jobs.py`.
- Outbox max-attempt migration matches approved default/data policy.

