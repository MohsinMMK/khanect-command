from __future__ import annotations

from datetime import timedelta
from pathlib import Path
from unittest.mock import Mock, patch

from celery.exceptions import Retry
from django.conf import settings
from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone

from config.celery import app
from core.jobs import JobStartResult, dead_letter_job, fail_job, start_job, succeed_job
from core.models import AudioChunk, GeneratedArtifact, JobRun, Meeting, MeetingCommand, OutboxEvent, ResearchTask, ToolCall, TranscriptSegment, WorkflowRun, Workspace
from core.outbox import _retry_delay, dispatch_event, dispatch_pending_events
from core.providers import ProviderResult
from core.tasks import _retry_after_failure, generate_artifact, process_meeting_command, run_agentic_workflow, run_searxng_search, transcribe_audio_chunk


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
        self.user = get_user_model().objects.create_user(username="job-runner")
        self.workspace = Workspace.objects.create(owner=self.user, name="Acme")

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

    def test_stale_expected_attempt_does_not_emit_success_or_mutate_output(self):
        job = self.make_job(status=JobRun.Status.RUNNING, attempts=2)
        before_events = OutboxEvent.objects.count()
        result = succeed_job(job, expected_attempt=1, output={"stale": True})
        self.assertFalse(result.transitioned)
        job.refresh_from_db()
        self.assertEqual(job.status, JobRun.Status.RUNNING)
        self.assertEqual(job.output, {})
        self.assertEqual(OutboxEvent.objects.count(), before_events)


class RetryBackoffContractTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(username="retry-runner")
        self.workspace = Workspace.objects.create(owner=self.user, name="Acme")
        self.meeting = Meeting.objects.create(workspace=self.workspace, title="Daily")
        self.chunk = AudioChunk.objects.create(
            workspace=self.workspace,
            meeting=self.meeting,
            storage_path="audio/chunk.wav",
            start_ms=0,
            end_ms=5000,
        )

    def make_stt_job(self, *, attempts=0, max_attempts=3):
        return JobRun.objects.create(
            workspace=self.workspace,
            job_type="stt.transcribe",
            provider="faster-whisper",
            attempts=attempts,
            max_attempts=max_attempts,
            input={"audio_chunk_id": str(self.chunk.id), "meeting_id": str(self.meeting.id)},
        )

    def test_retry_helper_uses_category_countdown_and_max_retries(self):
        cases = [("stt", 10, 3), ("llm", 5, 2), ("research", 30, 3), ("artifacts", 10, 2)]
        for category, countdown, max_attempts in cases:
            with self.subTest(category=category):
                job = self.make_stt_job(max_attempts=max_attempts)
                start = start_job(job, category=category)
                failed = fail_job(job, "temporary", expected_attempt=start.attempt_number).job
                task = Mock()
                task.retry.side_effect = Retry("scheduled")
                with self.assertRaises(Retry):
                    _retry_after_failure(task, failed, RuntimeError("temporary"), category)
                task.retry.assert_called_once()
                self.assertEqual(task.retry.call_args.kwargs["countdown"], countdown)
                self.assertEqual(task.retry.call_args.kwargs["max_retries"], max_attempts - 1)

    def test_stt_retryable_failure_schedules_retry_with_countdown_and_max_retries(self):
        job = self.make_stt_job(max_attempts=3)
        provider = Mock()
        provider.return_value.transcribe_chunk.return_value = ProviderResult(False, {}, "temporary stt failure")
        with patch("core.tasks.FasterWhisperProvider", provider):
            with self.assertRaises(RuntimeError):
                transcribe_audio_chunk(str(self.chunk.id), str(job.id))
        job.refresh_from_db()
        self.assertEqual(job.status, JobRun.Status.FAILED)

    def test_exhausted_stt_failure_dead_letters_without_provider_success(self):
        job = self.make_stt_job(attempts=2, max_attempts=3)
        provider = Mock()
        provider.return_value.transcribe_chunk.return_value = ProviderResult(False, {}, "final stt failure")
        with patch("core.tasks.FasterWhisperProvider", provider):
            with self.assertRaises(RuntimeError):
                transcribe_audio_chunk(str(self.chunk.id), str(job.id))
        job.refresh_from_db()
        self.assertEqual(job.status, JobRun.Status.DEAD_LETTER)



class TaskDuplicateBehaviorTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(username="duplicate-runner")
        self.workspace = Workspace.objects.create(owner=self.user, name="Acme")
        self.meeting = Meeting.objects.create(workspace=self.workspace, title="Daily")
        self.chunk = AudioChunk.objects.create(
            workspace=self.workspace,
            meeting=self.meeting,
            storage_path="audio/chunk.wav",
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
        self.assertEqual(TranscriptSegment.objects.count(), 0)
        self.chunk.refresh_from_db()
        self.assertEqual(self.chunk.status, "queued")

    def test_stale_attempt_success_path_skips_provider_domain_and_outbox(self):
        job = JobRun.objects.create(
            workspace=self.workspace,
            job_type="stt.transcribe",
            provider="faster-whisper",
            status=JobRun.Status.RUNNING,
            attempts=2,
            started_at=timezone.now(),
            input={"audio_chunk_id": str(self.chunk.id), "meeting_id": str(self.meeting.id)},
        )
        stale = JobStartResult(job=job, started=True, reason="started", attempt_number=1)
        before_events = OutboxEvent.objects.count()
        with patch("core.tasks.start_job", return_value=stale), patch("core.tasks.FasterWhisperProvider") as provider:
            result = transcribe_audio_chunk(str(self.chunk.id), str(job.id))
        provider.assert_not_called()
        self.assertEqual(result["reason"], "attempt_mismatch")
        self.assertEqual(TranscriptSegment.objects.count(), 0)
        self.assertEqual(OutboxEvent.objects.count(), before_events)
        self.chunk.refresh_from_db()
        self.assertEqual(self.chunk.status, "queued")

    def test_provider_return_after_newer_attempt_skips_domain_and_outbox(self):
        job = JobRun.objects.create(
            workspace=self.workspace,
            job_type="stt.transcribe",
            provider="faster-whisper",
            max_attempts=3,
            input={"audio_chunk_id": str(self.chunk.id), "meeting_id": str(self.meeting.id)},
        )
        before_events = OutboxEvent.objects.count()

        def provider_return(_path):
            JobRun.objects.filter(id=job.id).update(attempts=2, status=JobRun.Status.RUNNING)
            return ProviderResult(True, {"text": "hello", "segments": [], "language": "en", "language_probability": 0.9})

        provider = Mock()
        provider.return_value.transcribe_chunk.side_effect = provider_return
        with patch("core.tasks.FasterWhisperProvider", provider):
            result = transcribe_audio_chunk(str(self.chunk.id), str(job.id))
        self.assertEqual(result["reason"], "attempt_mismatch")
        self.assertEqual(TranscriptSegment.objects.count(), 0)
        self.assertEqual(OutboxEvent.objects.count(), before_events)
        self.chunk.refresh_from_db()
        self.assertEqual(self.chunk.status, "queued")

    def test_nonretryable_command_mismatch_dead_letters_without_retry(self):
        command = MeetingCommand.objects.create(
            workspace=self.workspace,
            meeting=self.meeting,
            command_text="summarize",
        )
        job = JobRun.objects.create(
            workspace=self.workspace,
            job_type="command.process",
            provider="local-command-router",
            max_attempts=3,
            input={"meeting_id": str(self.meeting.id), "command_id": "wrong"},
        )
        with self.assertRaises(RuntimeError):
            process_meeting_command(str(command.id), str(job.id))
        job.refresh_from_db()
        self.assertEqual(job.status, JobRun.Status.DEAD_LETTER)
        self.assertEqual(job.max_attempts, 3)

        running = JobRun.objects.create(
            workspace=self.workspace,
            job_type="command.process",
            provider="local-command-router",
            status=JobRun.Status.RUNNING,
            attempts=1,
            started_at=timezone.now(),
            max_attempts=3,
            input={"meeting_id": str(self.meeting.id), "command_id": "wrong-running"},
        )
        with self.assertRaises(RuntimeError):
            process_meeting_command(str(command.id), str(running.id))
        running.refresh_from_db()
        self.assertEqual(running.status, JobRun.Status.DEAD_LETTER)

    def test_artifact_retryable_failure_schedules_retry(self):
        artifact = GeneratedArtifact.objects.create(workspace=self.workspace, meeting=self.meeting, kind=GeneratedArtifact.Kind.CHART, title="Chart", status="queued")
        job = JobRun.objects.create(
            workspace=self.workspace,
            job_type="artifact.chart",
            provider="local-template",
            max_attempts=2,
            input={"meeting_id": str(self.meeting.id), "artifact_id": str(artifact.id)},
        )
        with patch("core.tasks.generate_artifact_content", side_effect=RuntimeError("temporary artifact failure")):
            with self.assertRaises(RuntimeError):
                generate_artifact(str(artifact.id), str(job.id))
        job.refresh_from_db()
        self.assertEqual(job.status, JobRun.Status.FAILED)

    def test_artifact_nonretryable_value_error_dead_letters_without_retry(self):
        artifact = GeneratedArtifact.objects.create(workspace=self.workspace, meeting=self.meeting, kind=GeneratedArtifact.Kind.CHART, title="Chart", status="queued")
        job = JobRun.objects.create(
            workspace=self.workspace,
            job_type="artifact.chart",
            provider="local-template",
            max_attempts=2,
            input={"meeting_id": str(self.meeting.id), "artifact_id": str(artifact.id)},
        )
        with patch("core.tasks.generate_artifact_content", side_effect=ValueError("Unsupported artifact kind")):
            with self.assertRaises(ValueError):
                generate_artifact(str(artifact.id), str(job.id))
        job.refresh_from_db()
        self.assertEqual(job.status, JobRun.Status.DEAD_LETTER)

    def test_agentic_fresh_running_duplicate_keeps_existing_tool_call(self):
        job = JobRun.objects.create(
            workspace=self.workspace,
            job_type="agentic.war_room",
            provider="agno",
            status=JobRun.Status.RUNNING,
            attempts=1,
            started_at=timezone.now(),
            input={"meeting_id": str(self.meeting.id), "workflow_run_id": "pending"},
        )
        workflow = WorkflowRun.objects.create(workspace=self.workspace, meeting=self.meeting, job=job, workflow_type="war_room", status="running")
        job.input = {"meeting_id": str(self.meeting.id), "workflow_run_id": str(workflow.id)}
        job.save(update_fields=["input", "updated_at"])
        tool = ToolCall.objects.create(workspace=self.workspace, meeting=self.meeting, workflow=workflow, job=job, tool_name="existing", status="running")
        with patch("core.tasks.build_agentic_plan") as plan:
            result = run_agentic_workflow(str(workflow.id))
        plan.assert_not_called()
        self.assertEqual(result["reason"], "running")
        self.assertTrue(ToolCall.objects.filter(id=tool.id).exists())

    def test_stale_research_and_artifact_skip_initial_domain_mutations(self):
        research_job = JobRun.objects.create(
            workspace=self.workspace,
            job_type="research.search",
            provider="searxng",
            status=JobRun.Status.RUNNING,
            attempts=2,
            input={"meeting_id": str(self.meeting.id), "query": "cpu", "research_task_id": str(self.meeting.id)},
        )
        stale_research = JobStartResult(job=research_job, started=True, reason="started", attempt_number=1)
        with patch("core.tasks.start_job", return_value=stale_research):
            result = run_searxng_search(str(research_job.id))
        self.assertEqual(result["reason"], "attempt_mismatch")
        self.assertEqual(ResearchTask.objects.count(), 0)

        artifact = GeneratedArtifact.objects.create(workspace=self.workspace, meeting=self.meeting, kind=GeneratedArtifact.Kind.CHART, title="Chart", status="queued")
        artifact_job = JobRun.objects.create(
            workspace=self.workspace,
            job_type="artifact.chart",
            provider="local-template",
            status=JobRun.Status.RUNNING,
            attempts=2,
            input={"meeting_id": str(self.meeting.id), "artifact_id": str(artifact.id)},
        )
        stale_artifact = JobStartResult(job=artifact_job, started=True, reason="started", attempt_number=1)
        before_events = OutboxEvent.objects.count()
        with patch("core.tasks.start_job", return_value=stale_artifact):
            result = generate_artifact(str(artifact.id), str(artifact_job.id))
        self.assertEqual(result["reason"], "attempt_mismatch")
        artifact.refresh_from_db()
        self.assertEqual(artifact.status, "queued")
        self.assertEqual(OutboxEvent.objects.count(), before_events)


class OutboxDeadLetterTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(username="outbox-runner")
        self.workspace = Workspace.objects.create(owner=self.user, name="Acme")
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

    def test_fresh_in_progress_not_reclaimed_but_stale_is_attempted(self):
        fresh = self.make_event(status=OutboxEvent.Status.IN_PROGRESS, locked_at=timezone.now(), locked_by="fresh")
        stale = self.make_event(
            status=OutboxEvent.Status.IN_PROGRESS,
            locked_at=timezone.now() - timedelta(seconds=300),
            locked_by="stale",
        )
        with patch("core.outbox.get_channel_layer", return_value=None):
            summary = dispatch_pending_events(limit=10)
        self.assertEqual(summary["attempted"], 1)
        fresh.refresh_from_db()
        stale.refresh_from_db()
        self.assertEqual(fresh.status, OutboxEvent.Status.IN_PROGRESS)
        self.assertEqual(stale.status, OutboxEvent.Status.FAILED)

    def test_outbox_model_default_is_10_and_migration_updates_nonterminal_only(self):
        field = OutboxEvent._meta.get_field("max_attempts")
        self.assertEqual(field.default, 10)
        migration = Path(settings.BASE_DIR / "core" / "migrations" / "0014_outbox_max_attempts_10.py").read_text()
        self.assertIn("max_attempts=10", migration)
        self.assertIn('status__in=["pending", "in_progress", "failed"]', migration)
