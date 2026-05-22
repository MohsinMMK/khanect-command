# R001 Code Review — Step 3: Add coverage tests

Status: REVISE

## Findings

1. `apps/api/core/tests/test_idempotency_coverage.py:16,91,159` — Shared `MEDIA_ROOT` across whole class makes file-count assertions order-dependent. `@override_settings(MEDIA_ROOT=mkdtemp(...))` runs once at import/class decoration, while DB rolls back per test but files remain. `test_audio_replay...` leaves one file; later `test_json_and_multipart_conflicts...` creates another and still expects total files == 1. Use per-test temp dir/cleanup (`TemporaryDirectory` in `setUp` + `override_settings`, cleanup in `addCleanup`) or assert delta/count under current chunk path only.

## Verification

- `cd apps/api && python3 manage.py test core.tests.test_idempotency_coverage --verbosity=2` failed locally: `ModuleNotFoundError: No module named 'django'`.

## Notes

Previous gaps closed: generic job replay now asserts outbox/domain counts; audio replay/conflict now assert single stored file intent. Need isolate media files so coverage test suite is stable.
