# R001 Plan Review — Step 4: Add integration tests

Verdict: APPROVE

Plan now covers required circuit behaviors with real task/service paths: success reset, repeated failure opening circuit, open-circuit short-circuit, embedding fallback semantics, artifact/Agno skips, status sanitization/privacy.

Must keep while implementing:
- Use `override_settings(PROVIDER_FAILURE_THRESHOLD=2, PROVIDER_COOLDOWN_SECONDS=...)` or explicit 3 calls. Avoid relying on global defaults.
- For open-circuit tests, assert provider/generator/planner mock not called and `failure_count` + `circuit_open_until` unchanged after refresh.
- Assert tasks raise `ProviderCircuitOpen` where task code re-raises, while job/entity state is still failed/degraded with safe message.
- Status test must seed `openai:<workspace_id>` plus secret-looking `last_error`; assert `/api/status/` omits scoped key and secret/error text, and `/api/provider-health/` hides scoped rows for non-staff but shows `display_provider="openai"` for staff without `last_error`.
- Keep STT coverage visible. Existing `test_provider_failure_recovery.py` covers STT failure/recovery; if new integration file becomes canonical, add one faster-whisper open-circuit skip test or reference existing coverage in STATUS.
- Avoid brittle timestamp equality unless comparing same saved value after refresh; otherwise assert future/non-null and unchanged for skip paths.

No blockers. Proceed to implementation.
