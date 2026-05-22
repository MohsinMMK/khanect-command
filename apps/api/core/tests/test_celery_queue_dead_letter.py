from __future__ import annotations

from datetime import timedelta
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch

from django.conf import settings
from django.test import TestCase
from django.utils import timezone

from config.celery import app
from core.jobs import dead_letter_job, fail_job, start_job, succeed_job
from core.models import AudioChunk, JobRun, Meeting, OutboxEvent, Workspace
from core.outbox import _retry_delay, dispatch_event
from core.tasks import transcribe_audio_chunk


class CeleryQueueRoutingTests(TestCase):
    def test_reliability_queues_declared_and_routes_resolve(self):
        queues = {queue.name for queue in settings.CELERY_TASK_QUEUES}
        self.assertEqual(set(settings.CELERY_RELIABILITY_QUEUES), queues)
        cases = {
            "core.transcribe_audio_chunk": "stt",
            "core.generate_with_ollama": "llm",
            "core.process_meeting_command": "llm",
            "core.update_meeting_summary": "llm",
            "core.run_agentic_workflow": "llm",
            "core.run_searxng_search": "research",
            "core.generate_artifact": "artifacts",
            "core.dispatch_outbox_events": "outbox",
            "core.health_probe": "maintenance",
        }
        for task_name, queue in cases.items():
            with self.subTest(task_name=task_name):
                route = app.amqp.router.route({}, task_name, (), {})
                self.assertEqual(route["queue"].name, queue)
        unknown = app.amqp.router.route({}, "core.unknown_task", (), {})
        self.assertEqual(unknown["queue"].name, "default")


class JobRunTransitionTests(TestCase):
    def setUp(self):
        self.workspace = Workspace.objects.create(name="Acme")

    def make_job(self, **kwargs):
        defaults = {"workspace": self.workspace, "job_type": "llm.generate", "provider": "ollama", "max_attempts": 3}
        defaults.update(kwargs)
        return JobRun.objects.create(**defaults)

    def test_start_job_transitions_and_skips_duplicates(self):
        job = self.make_job()
        first = start_job(job, category="llm")
        self.assertTrue(first.started)
        self.assertEqual(first.attempt_number, 1)
        duplicate = start_job(job, category="llm")
        self.assertFalse(duplicate.started)
        self.assertEqual(duplicate.reason, "running")
        self.assertEqual(duplicate.job.attempts, 1)

        stale = duplicate.job
        stale.started_at = timezone.now() - timedelta(seconds=120)
        stale.save(update_fields=["started_at", "updated_at"])
        retry = start_job(stale, category="llm")
        self.assertTrue(retry.started)
        self.assertEqual(retry.attempt_number, 2)

    def test_stale_running_at_max_dead_letters_and_terminal_never_restarts(self):
        job = self.make_job(status=JobRun.Status.RUNNING, attempts=3, started_at=timezone.now() - timedelta(seconds=120))
        result = start_job(job, category="llm")
        self.assertFalse(result.started)
        self.assertEqual(result.job.status, JobRun.Status.DEAD_LETTER)
        self.assertEqual(start_job(result.job, category="llm").reason, "terminal")

    def test_fail_succeed_and_expected_attempt_guard(self):
        job = self.make_job()
        start = start_job(job, category="llm")
        failed = fail_job(job, "temporary", expected_attempt=start.attempt_number)
        self.assertTrue(failed.transitioned)
        self.assertEqual(failed.job.status, JobRun.Status.FAILED)

        retry = start_job(job, category="llm")
        stale_success = succeed_job(job, expected_attempt=1, output={"stale": True})
        self.assertFalse(stale_success.transitioned)
        self.assertEqual(stale_success.reason, "attempt_mismatch")
        retry.job.refresh_from_db()
        self.assertEqual(retry.job.status, JobRun.Status.RUNNING)
        ok = succeed_job(job, expected_attempt=retry.attempt_number, output={"ok": True})
        self.assertTrue(ok.transitioned)
        self.assertEqual(ok.job.status, JobRun.Status.SUCCEEDED)

    def test_dead_letter_terminal_preserves_max_attempts(self):
        job = self.make_job(max_attempts=5)
        start = start_job(job, category="llm")
        result = dead_letter_job(job, "validation mismatch", expected_attempt=start.attempt_number)
        self.assertTrue(result.transitioned)
        self.assertEqual(result.job.status, JobRun.Status.DEAD_LETTER)
        self.assertEqual(result.job.max_attempts, 5)


class TaskDuplicateBehaviorTests(TestCase):
    def setUp(self):
        self.workspace = Workspace.objects.create(name="Acme")
        self.meeting = Meeting.objects.create(workspace=self.workspace, title="Daily")
        self.chunk = AudioChunk.objects.create(
            workspace=self.workspace,
            meeting=self.meeting,
            storage_path="audio/chunk.wav",
            mime_type="audio/wav",
            byte_size=4,
            start_ms=0,
            end_ms=5000,
        )

    def test_terminal_duplicate_skips_provider(self):
        job = JobRun.objects.create(
            workspace=self.workspace,
            job_type="stt.transcribe",
            provider="faster-whisper",
            status=JobRun.Status.SUCCEEDED,
            output={"done": True},
            input={"audio_chunk_id": str(self.chunk.id), "meeting_id": str(self.meeting.id)},
        )
        with patch("core.tasks.FasterWhisperProvider") as provider:
            result = transcribe_audio_chunk(str(self.chunk.id), str(job.id))
        provider.assert_not_called()
        self.assertEqual(result["reason"], "terminal")

    def test_fresh_running_duplicate_skips_provider(self):
        job = JobRun.objects.create(
            workspace=self.workspace,
            job_type="stt.transcribe",
            provider="faster-whisper",
            status=JobRun.Status.RUNNING,
            attempts=1,
            started_at=timezone.now(),
            input={"audio_chunk_id": str(self.chunk.id), "meeting_id": str(self.meeting.id)},
        )
        with patch("core.tasks.FasterWhisperProvider") as provider:
            result = transcribe_audio_chunk(str(self.chunk.id), str(job.id))
        provider.assert_not_called()
        self.assertEqual(result["reason"], "running")


class OutboxDeadLetterTests(TestCase):
    def setUp(self):
        self.workspace = Workspace.objects.create(name="Acme")
        self.meeting = Meeting.objects.create(workspace=self.workspace, title="Daily")

    def make_event(self, **kwargs):
        defaults = {
            "workspace": self.workspace,
            "meeting": self.meeting,
            "aggregate_type": "meeting",
            "aggregate_id": str(self.meeting.id),
            "event_type": "meeting.updated",
            "payload": {"meeting_id": str(self.meeting.id), "value": "keep"},
        }
        defaults.update(kwargs)
        return OutboxEvent.objects.create(**defaults)

    def test_failed_publish_preserves_replayable_row(self):
        event = self.make_event()
        with patch("core.outbox.get_channel_layer", return_value=None):
            self.assertFalse(dispatch_event(event))
        event.refresh_from_db()
        self.assertEqual(event.status, OutboxEvent.Status.FAILED)
        self.assertEqual(event.payload["value"], "keep")
        self.assertIsNone(event.published_at)
        self.assertIsNotNone(event.next_attempt_at)

    def test_final_failure_dead_letters_and_delay_caps(self):
        event = self.make_event(attempts=9, max_attempts=10)
        with patch("core.outbox.get_channel_layer", return_value=None):
            self.assertFalse(dispatch_event(event))
        event.refresh_from_db()
        self.assertEqual(event.status, OutboxEvent.Status.DEAD_LETTER)
        self.assertIsNotNone(event.dead_lettered_at)
        self.assertEqual(_retry_delay(999), timedelta(seconds=300))

    def test_outbox_model_default_is_10_and_migration_updates_nonterminal_only(self):
        field = OutboxEvent._meta.get_field("max_attempts")
        self.assertEqual(field.default, 10)
        migration = Path(settings.BASE_DIR / "core" / "migrations" / "0014_outbox_max_attempts_10.py").read_text()
        self.assertIn("max_attempts=10", migration)
        self.assertIn('status__in=["pending", "in_progress", "failed"]', migration)
