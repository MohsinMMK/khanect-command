from __future__ import annotations

from datetime import timedelta

from django.contrib.auth import get_user_model
from django.conf import settings
from django.test import TestCase
from django.utils import timezone

from core.jobs import fail_job, start_job, succeed_job
from core.models import JobRun, Meeting, OutboxEvent, ProviderHealth, Workspace
from core.provider_health import ProviderCircuitOpen, assert_provider_available, record_provider_failure, record_provider_success


class ProviderRuntimeSettingsTests(TestCase):
    def test_phase13_celery_routes_are_named_by_work_type(self):
        self.assertEqual(settings.CELERY_TASK_DEFAULT_QUEUE, "default")
        self.assertEqual(settings.CELERY_TASK_ROUTES["core.generate_artifact"]["queue"], "artifacts")
        self.assertEqual(settings.CELERY_TASK_ROUTES["core.generate_with_ollama"]["queue"], "llm")
        self.assertEqual(settings.CELERY_TASK_ROUTES["core.process_meeting_command"]["queue"], "llm")
        self.assertEqual(settings.CELERY_TASK_ROUTES["core.update_meeting_summary"]["queue"], "llm")
        self.assertEqual(settings.CELERY_TASK_ROUTES["core.health_probe"]["queue"], "maintenance")
        self.assertEqual(settings.CELERY_TASK_ROUTES["core.run_searxng_search"]["queue"], "research")
        self.assertEqual(settings.CELERY_TASK_ROUTES["core.transcribe_audio_chunk"]["queue"], "stt")

    def test_provider_retry_timeout_and_circuit_settings_are_configurable(self):
        self.assertGreaterEqual(settings.PROVIDER_FAILURE_THRESHOLD, 1)
        self.assertGreaterEqual(settings.PROVIDER_COOLDOWN_SECONDS, 1)
        self.assertGreaterEqual(settings.PROVIDER_TIMEOUT_SECONDS, 1)
        self.assertGreaterEqual(settings.PROVIDER_MAX_RETRIES, 0)
        self.assertGreaterEqual(settings.STT_PROVIDER_MAX_RETRIES, 0)
        self.assertGreaterEqual(settings.STT_TASK_SOFT_TIME_LIMIT_SECONDS, 1)
        self.assertGreaterEqual(settings.STT_TASK_TIME_LIMIT_SECONDS, settings.STT_TASK_SOFT_TIME_LIMIT_SECONDS)
        self.assertEqual(settings.CELERY_TASK_ANNOTATIONS["core.transcribe_audio_chunk"]["soft_time_limit"], settings.STT_TASK_SOFT_TIME_LIMIT_SECONDS)
        self.assertEqual(settings.CELERY_TASK_ANNOTATIONS["core.process_meeting_command"]["soft_time_limit"], settings.COMMAND_TASK_SOFT_TIME_LIMIT_SECONDS)
        self.assertGreaterEqual(settings.COMMAND_TASK_TIME_LIMIT_SECONDS, settings.COMMAND_TASK_SOFT_TIME_LIMIT_SECONDS)


class ProviderHealthFoundationTests(TestCase):
    def test_provider_failure_clamps_invalid_threshold_and_cooldown(self):
        health = record_provider_failure("ollama", "timeout", failure_threshold=0, cooldown_seconds=0)

        self.assertEqual(health.status, ProviderHealth.Status.DOWN)
        self.assertIsNotNone(health.circuit_open_until)
        self.assertGreater(health.circuit_open_until, timezone.now())

    def test_provider_failure_opens_circuit_after_threshold(self):
        first = record_provider_failure("ollama", "timeout", failure_threshold=3, cooldown_seconds=60)
        second = record_provider_failure("ollama", "timeout", failure_threshold=3, cooldown_seconds=60)
        third = record_provider_failure("ollama", "timeout", failure_threshold=3, cooldown_seconds=60)

        self.assertEqual(first.status, ProviderHealth.Status.DEGRADED)
        self.assertEqual(second.status, ProviderHealth.Status.DEGRADED)
        self.assertEqual(third.status, ProviderHealth.Status.DOWN)
        self.assertEqual(third.failure_count, 3)
        self.assertIsNotNone(third.circuit_open_until)
        self.assertGreater(third.circuit_open_until, timezone.now())

        with self.assertRaises(ProviderCircuitOpen):
            assert_provider_available("ollama")

    def test_provider_success_resets_failure_state(self):
        health = ProviderHealth.objects.create(
            provider="searxng",
            status=ProviderHealth.Status.DOWN,
            failure_count=4,
            circuit_open_until=timezone.now() + timedelta(minutes=5),
            last_error="previous timeout",
        )

        recovered = record_provider_success("searxng")

        self.assertEqual(recovered.id, health.id)
        self.assertEqual(recovered.status, ProviderHealth.Status.OK)
        self.assertEqual(recovered.failure_count, 0)
        self.assertIsNone(recovered.circuit_open_until)
        self.assertEqual(recovered.last_error, "")

    def test_expired_circuit_allows_provider_call(self):
        ProviderHealth.objects.create(
            provider="faster-whisper",
            status=ProviderHealth.Status.DOWN,
            failure_count=3,
            circuit_open_until=timezone.now() - timedelta(seconds=1),
            last_error="old failure",
        )

        assert_provider_available("faster-whisper")


class JobLifecycleFoundationTests(TestCase):
    def setUp(self):
        user = get_user_model().objects.create_user(username="provider-jobs", password="pass")
        self.workspace = Workspace.objects.create(owner=user, name="Provider Jobs", slug="provider-jobs")

    def test_start_and_succeed_job_record_timestamps_and_output(self):
        job = JobRun.objects.create(workspace=self.workspace, job_type="llm.summary", provider="ollama")

        running = start_job(job).job
        self.assertEqual(running.status, JobRun.Status.RUNNING)
        self.assertEqual(running.attempts, 1)
        self.assertIsNotNone(running.started_at)

        finished = succeed_job(running, output={"summary": "done"}).job
        self.assertEqual(finished.status, JobRun.Status.SUCCEEDED)
        self.assertEqual(finished.output, {"summary": "done"})
        self.assertIsNotNone(finished.finished_at)

    def test_fail_job_marks_dead_letter_and_emits_event_at_max_attempts(self):
        meeting = Meeting.objects.create(workspace=self.workspace, title="Provider failure")
        job = JobRun.objects.create(
            workspace=self.workspace,
            job_type="stt.transcribe",
            provider="faster-whisper",
            attempts=3,
            max_attempts=3,
            input={"meeting_id": str(meeting.id), "audio_chunk_id": "chunk-1"},
        )

        job = start_job(job).job
        failed = fail_job(job, "model timed out", event_type="job.failed").job

        self.assertEqual(failed.status, JobRun.Status.DEAD_LETTER)
        self.assertEqual(failed.last_error, "model timed out")
        event = OutboxEvent.objects.get(event_type="job.failed")
        self.assertEqual(event.payload["job_id"], str(job.id))
        self.assertEqual(event.payload["meeting_id"], str(meeting.id))
        self.assertEqual(event.payload["status"], JobRun.Status.DEAD_LETTER)
