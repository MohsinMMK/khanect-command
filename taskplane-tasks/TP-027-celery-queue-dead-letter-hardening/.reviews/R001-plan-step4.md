# R001 Plan Review — Step 4: Add queue/dead-letter tests

Status: REVISE

## Findings

1. Step 4 plan too thin. STATUS only lists broad task checklist. Prior Step 1/3 policy has many required edge cases. Need explicit test matrix before coding.

2. Queue route tests must use Celery router resolution, not only `settings.CELERY_TASK_ROUTES` dict equality. Cover every named task:
   - `core.transcribe_audio_chunk` -> `stt`
   - `core.generate_with_ollama`, `core.process_meeting_command`, `core.update_meeting_summary`, `core.run_agentic_workflow` -> `llm`
   - `core.run_searxng_search` -> `research`
   - `core.generate_artifact` -> `artifacts`
   - `core.dispatch_outbox_events` -> `outbox`
   - `core.health_probe` -> `maintenance`
   - unknown task -> `default`
   Also assert `CELERY_TASK_QUEUES` contains required reliability queues.

3. JobRun tests must cover atomic state-machine contract, not only happy retry exhaustion:
   - `queued/failed -> running` increments attempts and sets attempt token.
   - fresh duplicate `running` returns `reason="running"` and does not increment attempts.
   - stale `running` below max attempts starts new attempt.
   - stale `running` at max attempts dead-letters.
   - `fail_job` transitions `running -> failed` before exhaustion and `running -> dead_letter` at exhaustion.
   - `succeed_job`/`fail_job` with stale `expected_attempt` no-op and cannot overwrite newer attempt or terminal state.
   - terminal rows (`succeeded`, `dead_letter`) never restart.
   - nonretryable terminal path via `dead_letter_job`/`terminal=True` sets `dead_letter` immediately.

4. Representative task-level tests needed. Helper-only tests could pass while tasks still ignore start result / attempt token / category. Add at least one provider-backed task test with mocked provider showing:
   - terminal duplicate returns skip payload and does not call provider.
   - fresh running duplicate does not call provider/domain mutation.
   - failed provider path records `failed` then final attempt records `dead_letter` with event payload status.

5. Outbox tests must extend existing `test_outbox_dispatcher.py` coverage or new file without duplicating weak checks. Required specifics:
   - failed publish preserves same `OutboxEvent` row, payload, aggregate fields, `published_at=None`, replayable `next_attempt_at`.
   - final failure with `max_attempts=10` dead-letters and remains excluded from later dispatch.
   - retry delay index caps after delay table end.
   - stale `IN_PROGRESS` event can be reclaimed; fresh `IN_PROGRESS` cannot.

6. Migration/default coverage missing. Since Step 1/3 required `OutboxEvent.max_attempts` default 10/data alignment, Step 4 should assert new model default is 10 and existing nonterminal rows behavior if migration test feasible. At minimum model default test.

## Required plan change

Update STATUS Step 4 with concrete test list above, grouped by route resolution, JobRun transitions, representative task behavior, and outbox replay/dead-letter behavior. Then implement `apps/api/core/tests/test_celery_queue_dead_letter.py` with fixtures using mocked providers/channel layer, no external services, no VPS mutation.

## Notes

Keep tests deterministic: use Django `TestCase`, `timezone.now()` patches or explicit timestamps, and mock providers/channel layer. Avoid real Celery worker/broker. Route resolution via app/router is enough.
