from __future__ import annotations

from pathlib import Path

TEST_DIR = Path(__file__).resolve().parent

CRITICAL_COVERAGE = {
    "test_auth_workspace.py": [
        "test_session_login_logout_flow",
        "test_authenticated_user_cannot_access_other_users_private_data",
        "test_idempotency_key_replays_same_body_and_rejects_mismatch",
    ],
    "test_meeting_dashboard.py": [
        "test_create_list_end_snapshot_flow",
        "test_transcript_creates_segment_outbox_and_snapshot",
        "test_artifact_job_and_events_visible_in_snapshot",
    ],
    "test_command_workflow.py": [
        "test_command_endpoint_queues_command_job_and_snapshot",
        "test_process_summary_command_queues_summary_refresh",
        "test_process_unsupported_command_is_honest_and_idempotent",
    ],
    "test_health_status.py": [
        "test_status_reports_dependencies_providers_and_jobs",
        "test_provider_down_degrades_overall_but_keeps_endpoint_200",
    ],
    "test_provider_foundation.py": [
        "test_provider_failure_opens_circuit_after_threshold",
        "test_fail_job_marks_dead_letter_and_emits_event_at_max_attempts",
    ],
    "test_provider_jobs.py": [
        "test_generate_with_ollama_task_records_success",
        "test_run_searxng_search_task_records_failure",
    ],
    "test_summary_workflow.py": [
        "test_transcript_threshold_queues_summary_job_and_snapshot",
        "test_summary_task_circuit_open_marks_failed_without_provider_call",
    ],
    "test_structured_logging.py": [
        "test_json_formatter_and_sanitizer_redact_sensitive_fields",
        "test_task_boundary_logs",
    ],
    "test_production_env_validation.py": [
        "test_strict_dev_defaults_fail_without_secret_leak",
        "test_command_raises_for_unsafe_env",
    ],
}


def test_phase17_critical_regression_coverage_inventory() -> None:
    missing: list[str] = []
    for filename, expected_terms in CRITICAL_COVERAGE.items():
        path = TEST_DIR / filename
        if not path.exists():
            missing.append(f"missing file: {filename}")
            continue
        content = path.read_text(encoding="utf-8")
        for term in expected_terms:
            if term not in content:
                missing.append(f"{filename} missing coverage term: {term}")

    assert not missing, "Critical v1.1 regression coverage changed:\n" + "\n".join(missing)
