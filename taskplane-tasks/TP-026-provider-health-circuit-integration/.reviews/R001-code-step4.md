# R001 Code Review — Step 4: Add integration tests

Verdict: REVISE

## Blocking findings

1. `test_success_resets_existing_ollama_failure_state` seeds open circuit, then expects success. `open_health("ollama")` sets `circuit_open_until` 5 min future. `generate_with_ollama()` calls `assert_provider_available("ollama")` before provider, so it raises `ProviderCircuitOpen`, skips mock, fails job. Test cannot pass and contradicts circuit contract.
   - File: `apps/api/core/tests/test_provider_circuit_integration.py:32-46`
   - Fix: seed degraded/down health with no open circuit, or expired `circuit_open_until`, when testing success reset. Keep separate open-circuit skip test as-is.

## Verification

- `cd apps/api && python manage.py test ...` failed: `python` missing.
- `cd apps/api && python3 manage.py test ...` failed: `ModuleNotFoundError: No module named 'django'`.

No other blockers found in diff.
