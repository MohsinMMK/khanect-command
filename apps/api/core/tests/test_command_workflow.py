from __future__ import annotations

import json
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import Client, TestCase

from core.models import GeneratedArtifact, JobRun, Meeting, MeetingCommand, MeetingSummary, OutboxEvent, TranscriptSegment, Workspace
from core.services import create_transcript_segment, request_meeting_command
from core.tasks import generate_artifact, process_meeting_command


class CommandWorkflowTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.user = User.objects.create_user(username="command-user", password="pass")
        self.other_user = User.objects.create_user(username="command-other", password="pass")
        self.workspace = Workspace.objects.create(owner=self.user, name="Command", slug="command")
        self.other_workspace = Workspace.objects.create(owner=self.other_user, name="Other Command", slug="other-command")
        self.meeting = Meeting.objects.create(workspace=self.workspace, title="Command Meeting")
        self.other_meeting = Meeting.objects.create(workspace=self.other_workspace, title="Other Meeting")
        self.client = Client(HTTP_HOST="localhost")
        self.client.login(username="command-user", password="pass")
        self.client.post(f"/api/workspaces/{self.workspace.id}/switch/")

    def post_json(self, path: str, payload: dict, **extra):
        return self.client.post(path, data=json.dumps(payload), content_type="application/json", **extra)

    def test_command_endpoint_queues_command_job_and_snapshot(self):
        with patch("core.tasks.process_meeting_command.apply_async") as apply_async:
            with self.captureOnCommitCallbacks(execute=True):
                response = self.post_json(
                    f"/api/meetings/{self.meeting.id}/commands/",
                    {"command_text": "summarize this meeting"},
                    HTTP_IDEMPOTENCY_KEY="command-create",
                )
                replay = self.post_json(
                    f"/api/meetings/{self.meeting.id}/commands/",
                    {"command_text": "summarize this meeting"},
                    HTTP_IDEMPOTENCY_KEY="command-create",
                )

        self.assertEqual(response.status_code, 202)
        self.assertEqual(replay.status_code, 202)
        command = MeetingCommand.objects.get(id=response.json()["id"])
        self.assertEqual(replay.json()["id"], str(command.id))
        self.assertEqual(MeetingCommand.objects.count(), 1)
        self.assertEqual(command.workspace, self.workspace)
        self.assertEqual(command.status, MeetingCommand.Status.QUEUED)
        self.assertEqual(command.job.job_type, "command.process")
        self.assertEqual(command.job.input["meeting_id"], str(self.meeting.id))
        self.assertEqual(command.job.input["command_id"], str(command.id))
        apply_async.assert_called_once_with(args=[str(command.id), str(command.job_id)], queue="llm")
        self.assertEqual(OutboxEvent.objects.filter(event_type="meeting.command.queued").count(), 1)

        snapshot = self.client.get(f"/api/meetings/{self.meeting.id}/snapshot/")
        body = snapshot.json()
        self.assertEqual(body["commands"][0]["id"], str(command.id))
        self.assertIn("meeting.command.queued", {event["event_type"] for event in body["events"]})
        self.assertEqual(self.client.get(f"/api/jobs/?meeting={self.meeting.id}").json()[0]["id"], str(command.job_id))
        self.assertEqual(self.client.get(f"/api/commands/?meeting={self.meeting.id}").json()[0]["id"], str(command.id))
        self.assertEqual(self.client.get(f"/api/commands/?meeting={self.other_meeting.id}").json(), [])

    def test_command_endpoint_rejects_invalid_cross_workspace_and_wrong_segment(self):
        other_segment = TranscriptSegment.objects.create(workspace=self.other_workspace, meeting=self.other_meeting, text="Other")
        empty = self.post_json(f"/api/meetings/{self.meeting.id}/commands/", {"command_text": "   "}, HTTP_IDEMPOTENCY_KEY="command-empty")
        other = self.post_json(f"/api/meetings/{self.other_meeting.id}/commands/", {"command_text": "summarize"}, HTTP_IDEMPOTENCY_KEY="command-other")
        bad_segment = self.post_json(f"/api/meetings/{self.meeting.id}/commands/", {"command_text": "summarize", "transcript_segment": str(other_segment.id)}, HTTP_IDEMPOTENCY_KEY="command-bad-segment")

        self.assertEqual(empty.status_code, 400)
        self.assertEqual(other.status_code, 404)
        self.assertEqual(bad_segment.status_code, 404)

    def test_process_summary_command_queues_summary_refresh(self):
        with patch("core.tasks.process_meeting_command.apply_async"):
            command = request_meeting_command(workspace=self.workspace, meeting=self.meeting, command_text="summarize this meeting")
        with patch("core.tasks.update_meeting_summary.apply_async") as summary_apply:
            with self.captureOnCommitCallbacks(execute=True):
                output = process_meeting_command(str(command.id), str(command.job_id))

        command.refresh_from_db()
        command.job.refresh_from_db()
        summary = MeetingSummary.objects.get(meeting=self.meeting)
        self.assertEqual(command.status, MeetingCommand.Status.COMPLETED)
        self.assertEqual(command.command_type, MeetingCommand.CommandType.SUMMARY_REFRESH)
        self.assertEqual(command.result["summary_id"], str(summary.id))
        self.assertEqual(command.job.status, JobRun.Status.SUCCEEDED)
        self.assertEqual(output["command_id"], str(command.id))
        summary_apply.assert_called_once_with(args=[str(summary.id), str(summary.job_id)], queue="llm")
        completed = OutboxEvent.objects.get(event_type="meeting.command.completed", payload__command_id=str(command.id))
        running = OutboxEvent.objects.get(event_type="meeting.command.running", payload__command_id=str(command.id))
        self.assertEqual(completed.payload["meeting_id"], str(self.meeting.id))
        self.assertEqual(running.payload["meeting_id"], str(self.meeting.id))

    def test_process_research_and_artifact_commands_queue_child_jobs(self):
        with patch("core.tasks.process_meeting_command.apply_async"):
            research = request_meeting_command(workspace=self.workspace, meeting=self.meeting, command_text="research CPU whisper benchmarks")
            artifact = request_meeting_command(workspace=self.workspace, meeting=self.meeting, command_text="create chart artifact")

        with patch("core.tasks.run_searxng_search.apply_async") as research_apply, patch("core.tasks.generate_artifact.apply_async") as artifact_apply:
            with self.captureOnCommitCallbacks(execute=True):
                process_meeting_command(str(research.id), str(research.job_id))
                process_meeting_command(str(artifact.id), str(artifact.job_id))

        research.refresh_from_db()
        artifact.refresh_from_db()
        self.assertEqual(research.command_type, MeetingCommand.CommandType.RESEARCH_SEARCH)
        self.assertEqual(research.status, MeetingCommand.Status.COMPLETED)
        research_apply.assert_called_once()
        self.assertEqual(artifact.command_type, MeetingCommand.CommandType.ARTIFACT_REQUEST)
        self.assertEqual(artifact.status, MeetingCommand.Status.COMPLETED)
        self.assertTrue(GeneratedArtifact.objects.filter(id=artifact.result["artifact_id"]).exists())
        artifact_apply.assert_called_once()

    def test_canvas_command_creates_bounded_canvas_artifact_job_and_scene(self):
        TranscriptSegment.objects.create(workspace=self.workspace, meeting=self.meeting, speaker="A", text="API sends jobs to worker queue")
        TranscriptSegment.objects.create(workspace=self.workspace, meeting=self.meeting, speaker="B", text="Worker writes artifacts back to canvas")
        with patch("core.tasks.process_meeting_command.apply_async"):
            command = request_meeting_command(workspace=self.workspace, meeting=self.meeting, command_text="draw architecture from this discussion", source="typed")

        with patch("core.tasks.generate_artifact.apply_async") as artifact_apply:
            with self.captureOnCommitCallbacks(execute=True):
                process_meeting_command(str(command.id), str(command.job_id))

        command.refresh_from_db()
        artifact = GeneratedArtifact.objects.get(id=command.result["artifact_id"])
        job = JobRun.objects.get(input__artifact_id=str(artifact.id))
        self.assertEqual(artifact.kind, GeneratedArtifact.Kind.CANVAS)
        self.assertEqual(command.command_type, MeetingCommand.CommandType.ARTIFACT_REQUEST)
        self.assertEqual(command.result["kind"], GeneratedArtifact.Kind.CANVAS)
        self.assertEqual(job.input["bounded_context"]["segment_count"], 2)
        artifact_apply.assert_called_once()

        content = generate_artifact(str(artifact.id), str(job.id))
        artifact.refresh_from_db()
        self.assertEqual(artifact.status, "ready")
        self.assertIn("canvas_scene_id", content)
        self.assertTrue(artifact.canvas_scenes.filter(id=content["canvas_scene_id"]).exists())
        scene_json = content["scene_json"]
        evidence = scene_json["khanect"]["evidence"]
        self.assertEqual(evidence["version"], 1)
        self.assertEqual(len(evidence["refs"]), 2)
        generated_rectangle = scene_json["elements"][0]
        self.assertEqual(generated_rectangle["customData"]["khanect"]["evidenceRefs"][0]["type"], "transcript_segment")
        self.assertEqual(generated_rectangle["customData"]["khanect"]["evidenceRefs"][0]["label"], "A")
        self.assertTrue(OutboxEvent.objects.filter(event_type="artifact.processing", payload__artifact_id=str(artifact.id)).exists())
        ready = OutboxEvent.objects.get(event_type="artifact.ready", payload__artifact_id=str(artifact.id))
        self.assertEqual(ready.payload["canvas_scene"], content["canvas_scene_id"])

    def test_transcript_canvas_command_auto_routes_once_with_strict_source(self):
        with patch("core.tasks.process_meeting_command.apply_async") as apply_async:
            with self.captureOnCommitCallbacks(execute=True):
                segment = create_transcript_segment(workspace=self.workspace, meeting=self.meeting, speaker="User", text="Khanect please draw architecture from this discussion", source="audio_chunk")
                create_transcript_segment(workspace=self.workspace, meeting=self.meeting, speaker="User", text="We discussed architecture diagrams today", source="audio_chunk")
                create_transcript_segment(workspace=self.workspace, meeting=self.meeting, speaker="User", text="We should draw the architecture diagram later", source="audio_chunk")

        command = MeetingCommand.objects.get(transcript_segment=segment)
        self.assertEqual(command.source, "transcript")
        self.assertEqual(command.command_text, segment.text)
        self.assertEqual(MeetingCommand.objects.filter(source="transcript").count(), 1)
        apply_async.assert_called_once_with(args=[str(command.id), str(command.job_id)], queue="llm")

    def test_process_unsupported_command_is_honest_and_idempotent(self):
        with patch("core.tasks.process_meeting_command.apply_async"):
            command = request_meeting_command(workspace=self.workspace, meeting=self.meeting, command_text="do magic")

        first = process_meeting_command(str(command.id), str(command.job_id))
        second = process_meeting_command(str(command.id), str(command.job_id))

        command.refresh_from_db()
        self.assertEqual(command.status, MeetingCommand.Status.UNSUPPORTED)
        self.assertEqual(command.command_type, MeetingCommand.CommandType.UNSUPPORTED)
        self.assertEqual(first["command_id"], second["command_id"])
        event = OutboxEvent.objects.get(event_type="meeting.command.unsupported")
        self.assertEqual(event.payload["meeting_id"], str(self.meeting.id))
        self.assertEqual(OutboxEvent.objects.filter(event_type="meeting.command.unsupported").count(), 1)

    def test_process_command_rejects_mismatched_job_id_and_marks_failures(self):
        with patch("core.tasks.process_meeting_command.apply_async"):
            command = request_meeting_command(workspace=self.workspace, meeting=self.meeting, command_text="research test")
        wrong_job = JobRun.objects.create(workspace=self.workspace, job_type="command.process", provider="local-command-router", input={"meeting_id": str(self.meeting.id), "command_id": "wrong"})

        with self.assertRaisesRegex(RuntimeError, "does not match"):
            process_meeting_command(str(command.id), str(wrong_job.id))

        with patch("core.tasks.request_research_search", side_effect=RuntimeError("child queue failed")):
            with self.assertRaises(RuntimeError):
                process_meeting_command(str(command.id), str(command.job_id))

        command.refresh_from_db()
        command.job.refresh_from_db()
        self.assertEqual(command.status, MeetingCommand.Status.FAILED)
        self.assertEqual(command.error_message, "child queue failed")
        self.assertEqual(command.job.status, JobRun.Status.FAILED)
        failed = OutboxEvent.objects.get(event_type="meeting.command.failed", payload__command_id=str(command.id))
        self.assertEqual(failed.payload["meeting_id"], str(self.meeting.id))
