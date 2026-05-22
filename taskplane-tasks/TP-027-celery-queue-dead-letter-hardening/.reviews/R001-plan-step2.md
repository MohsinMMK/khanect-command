# R001 Plan Review — Step 2: Implement Celery queue routing

Verdict: APPROVE

## Why

Step 2 plan matches task contract and Step 1 policy. Current code already has `CELERY_TASK_DEFAULT_QUEUE`, `CELERY_TASK_ROUTES`, explicit `apply_async(queue=...)` calls, and prod worker listens on `default,stt,llm,research,artifacts,outbox,maintenance` with concurrency/prefetch 1. Planned change scope stays right: make queue declarations explicit, keep current routes aligned, avoid compose churn unless drift appears.

## Required guardrails for implementation

- Add explicit `CELERY_TASK_QUEUES` for all seven queues: `default`, `stt`, `llm`, `research`, `artifacts`, `outbox`, `maintenance`.
- Keep `CELERY_TASK_DEFAULT_QUEUE = "default"` and safe fallback for unmapped tasks.
- Prefer shared queue constants/mapping to reduce drift between `CELERY_TASK_ROUTES`, services `apply_async(queue=...)`, tests, and docs.
- Preserve existing explicit enqueue queues:
  - `transcribe_audio_chunk` → `stt`
  - `generate_with_ollama`, `process_meeting_command`, `update_meeting_summary`, `run_agentic_workflow` → `llm`
  - `run_searxng_search` → `research`
  - `generate_artifact` → `artifacts`
  - `dispatch_outbox_events` → `outbox`
  - `health_probe` → `maintenance`
- Do not mutate `infra/docker/compose.prod.yml` unless implementation finds command drift; current command already matches policy.
- Do not change retry/dead-letter state machine in Step 2 except minimal mechanical imports/constants. Leave JobRun behavior for Step 3.
- Add/prepare route-resolution tests in Step 4; Step 2 should be testable without broker/worker.

## Watch-outs

- Celery with Redis has no real broker dead-letter exchange. Do not imply queue declarations create broker-level DLQ. DB `JobRun`/`OutboxEvent` remains dead-letter source of truth.
- If `CELERY_TASK_CREATE_MISSING_QUEUES` is disabled or changed, all queues must be declared or task publishing can fail. If left default, explicit declarations still better for tests/docs.
- Avoid breaking eager/local test mode. Route resolution tests should inspect Celery config, not require Redis.

## Review status

Plan ok. Proceed Step 2 with guardrails above.
