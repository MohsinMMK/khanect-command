from __future__ import annotations

import json
from unittest.mock import Mock, patch

from django.contrib.auth import get_user_model
from django.test import Client, TestCase, override_settings

from core.models import ContextChunk, JobRun, Meeting, MeetingSummary, OutboxEvent, ProviderHealth, TranscriptSegment, UploadedContext, Workspace
from core.provider_health import ProviderCircuitOpen
from core.services import create_transcript_segment, request_summary_update
from core.summaries import build_summary_prompt, collect_summary_inputs
from core.tasks import update_meeting_summary


@override_settings(SUMMARY_TRIGGER_SEGMENT_COUNT=2)
class SummaryWorkflowTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.user = User.objects.create_user(username="summary-user", password="pass")
        self.other_user = User.objects.create_user(username="summary-other", password="pass")
        self.workspace = Workspace.objects.create(owner=self.user, name="Summary", slug="summary", ai_provider=Workspace.AiProvider.OLLAMA)
        self.other_workspace = Workspace.objects.create(owner=self.other_user, name="Other Summary", slug="other-summary")
        self.meeting = Meeting.objects.create(workspace=self.workspace, title="Summary Meeting")
        self.other_meeting = Meeting.objects.create(workspace=self.other_workspace, title="Other Meeting")
        self.client = Client(HTTP_HOST="localhost")
        self.client.login(username="summary-user", password="pass")
        self.client.post(f"/api/workspaces/{self.workspace.id}/switch/")

    def post_json(self, path: str, payload: dict):
        return self.client.post(path, data=json.dumps(payload), content_type="application/json")

    def test_transcript_threshold_queues_summary_job_and_snapshot(self):
        with patch("core.tasks.update_meeting_summary.apply_async") as apply_async:
            with self.captureOnCommitCallbacks(execute=True):
                create_transcript_segment(workspace=self.workspace, meeting=self.meeting, text="First", speaker="A")
                create_transcript_segment(workspace=self.workspace, meeting=self.meeting, text="Second", speaker="B")

        summary = MeetingSummary.objects.get(meeting=self.meeting)
        job = JobRun.objects.get(id=summary.job_id)
        self.assertEqual(summary.status, MeetingSummary.Status.QUEUED)
        self.assertEqual(job.job_type, "llm.summary_update")
        self.assertEqual(job.provider, "ollama")
        self.assertEqual(job.input["summary_id"], str(summary.id))
        apply_async.assert_called_once_with(args=[str(summary.id), str(job.id)], queue="llm")
        self.assertTrue(OutboxEvent.objects.filter(event_type="meeting.summary.queued", payload__summary_id=str(summary.id)).exists())

        snapshot = self.client.get(f"/api/meetings/{self.meeting.id}/snapshot/")
        self.assertEqual(snapshot.status_code, 200)
        self.assertEqual(snapshot.json()["summary"]["id"], str(summary.id))
        self.assertEqual(snapshot.json()["summary"]["status"], MeetingSummary.Status.QUEUED)

    def test_summary_task_success_uses_transcript_context_and_records_provider_ok(self):
        first = TranscriptSegment.objects.create(workspace=self.workspace, meeting=self.meeting, text="We shipped provider hardening.")
        TranscriptSegment.objects.create(workspace=self.workspace, meeting=self.meeting, text="Next we need summary workflow.")
        upload = UploadedContext.objects.create(workspace=self.workspace, name="Notes", mime_type="text/plain", content="CPU-only MVP context", status="ready")
        chunk = ContextChunk.objects.create(workspace=self.workspace, upload=upload, ordinal=1, text="CPU-only provider plan")
        with patch("core.tasks.update_meeting_summary.apply_async"):
            summary = request_summary_update(workspace=self.workspace, meeting=self.meeting, trigger="manual", transcript_segment=first)
        job = summary.job
        provider_result = Mock(
            ok=True,
            data={
                "text": json.dumps({"summary_text": "Provider hardening shipped.", "key_points": ["Summary workflow next"], "open_questions": ["Who owns UI?"]}),
                "model": "qwen3:1.7b",
                "status": "ok",
                "status_code": 200,
            },
            error="",
        )

        with patch("core.tasks.OllamaProvider") as provider_cls, patch("core.summaries.retrieve_context") as retrieve_context:
            provider_cls.return_value.generate.return_value = provider_result
            retrieve_context.return_value = [{"id": str(chunk.id), "text": chunk.text, "score": 2}]
            output = update_meeting_summary(str(summary.id), str(job.id))

        summary.refresh_from_db()
        job.refresh_from_db()
        self.assertEqual(summary.status, MeetingSummary.Status.READY)
        self.assertEqual(summary.summary_text, "Provider hardening shipped.")
        self.assertEqual(summary.key_points, ["Summary workflow next"])
        self.assertEqual(summary.open_questions, ["Who owns UI?"])
        self.assertEqual(summary.context_refs[0]["id"], str(chunk.id))
        self.assertEqual(summary.model_name, "qwen3:1.7b")
        self.assertEqual(job.status, JobRun.Status.SUCCEEDED)
        self.assertEqual(output["summary_id"], str(summary.id))
        self.assertEqual(ProviderHealth.objects.get(provider="ollama").status, ProviderHealth.Status.OK)
        self.assertTrue(OutboxEvent.objects.filter(event_type="meeting.summary.updated", payload__summary_id=str(summary.id)).exists())

    @override_settings(SUMMARY_MAX_SEGMENTS=3, SUMMARY_MAX_CONTEXT_CHUNKS=2, SUMMARY_PROMPT_CHAR_LIMIT=2000)
    def test_summary_inputs_are_cpu_bounded_and_chronological(self):
        upload = UploadedContext.objects.create(workspace=self.workspace, name="Notes", mime_type="text/plain", content="context", status="ready")
        for index in range(5):
            TranscriptSegment.objects.create(workspace=self.workspace, meeting=self.meeting, text=f"Segment {index}", start_ms=index * 1000)
            ContextChunk.objects.create(workspace=self.workspace, upload=upload, ordinal=index + 1, text=f"context chunk {index}")

        inputs = collect_summary_inputs(self.meeting)
        prompt = build_summary_prompt(self.meeting, **inputs)

        self.assertEqual([segment.text for segment in inputs["segments"]], ["Segment 2", "Segment 3", "Segment 4"])
        self.assertLessEqual(len(inputs["context_results"]), 2)
        self.assertLessEqual(len(prompt), 2000)

    def test_summary_task_failure_marks_summary_job_and_provider_degraded(self):
        with patch("core.tasks.update_meeting_summary.apply_async"):
            summary = request_summary_update(workspace=self.workspace, meeting=self.meeting, trigger="manual")
        result = Mock(ok=False, data={}, error="ollama unavailable")

        with patch("core.tasks.OllamaProvider") as provider_cls:
            provider_cls.return_value.generate.return_value = result
            with self.assertRaises(RuntimeError):
                update_meeting_summary(str(summary.id), str(summary.job_id))

        summary.refresh_from_db()
        summary.job.refresh_from_db()
        self.assertEqual(summary.status, MeetingSummary.Status.FAILED)
        self.assertEqual(summary.error_message, "ollama unavailable")
        self.assertEqual(summary.job.status, JobRun.Status.FAILED)
        self.assertEqual(ProviderHealth.objects.get(provider="ollama").status, ProviderHealth.Status.DEGRADED)
        self.assertTrue(OutboxEvent.objects.filter(event_type="meeting.summary.failed", payload__summary_id=str(summary.id)).exists())

    def test_summary_task_circuit_open_marks_failed_without_provider_call(self):
        with patch("core.tasks.update_meeting_summary.apply_async"):
            summary = request_summary_update(workspace=self.workspace, meeting=self.meeting, trigger="manual")

        with patch("core.tasks.assert_provider_available", side_effect=ProviderCircuitOpen("ollama circuit open")) as available, patch("core.tasks.OllamaProvider") as provider_cls:
            with self.assertRaises(ProviderCircuitOpen):
                update_meeting_summary(str(summary.id), str(summary.job_id))

        summary.refresh_from_db()
        summary.job.refresh_from_db()
        available.assert_called_once_with("ollama")
        provider_cls.return_value.generate.assert_not_called()
        self.assertEqual(summary.status, MeetingSummary.Status.FAILED)
        self.assertEqual(summary.job.status, JobRun.Status.DEAD_LETTER)
        self.assertEqual(summary.error_message, "ollama provider temporarily unavailable")
        self.assertTrue(OutboxEvent.objects.filter(event_type="meeting.summary.failed", payload__summary_id=str(summary.id)).exists())

    def test_summary_task_rejects_mismatched_job_id(self):
        with patch("core.tasks.update_meeting_summary.apply_async"):
            summary = request_summary_update(workspace=self.workspace, meeting=self.meeting, trigger="manual")
        wrong_job = JobRun.objects.create(workspace=self.workspace, job_type="llm.summary_update", provider="ollama", input={"meeting_id": str(self.meeting.id), "summary_id": "wrong"})

        with self.assertRaisesRegex(RuntimeError, "does not match"):
            update_meeting_summary(str(summary.id), str(wrong_job.id))

    def test_manual_summary_endpoint_is_workspace_scoped_and_dedupes_pending(self):
        with patch("core.tasks.update_meeting_summary.apply_async") as apply_async:
            with self.captureOnCommitCallbacks(execute=True):
                first = self.client.post(f"/api/meetings/{self.meeting.id}/summary/")
                second = self.client.post(f"/api/meetings/{self.meeting.id}/summary/")

        self.assertEqual(first.status_code, 202)
        self.assertEqual(second.status_code, 202)
        self.assertEqual(first.json()["id"], second.json()["id"])
        self.assertEqual(MeetingSummary.objects.filter(meeting=self.meeting).count(), 1)
        apply_async.assert_called_once()

        other = self.client.post(f"/api/meetings/{self.other_meeting.id}/summary/")
        self.assertEqual(other.status_code, 404)
