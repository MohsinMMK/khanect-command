from __future__ import annotations

import json
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase, override_settings

from core.models import AudioChunk, GeneratedArtifact, IdempotencyKey, JobRun, Meeting, MeetingCommand, OutboxEvent, ResearchTask, TranscriptSegment, WorkflowRun, Workspace


class IdempotencyCoverageTests(TestCase):
    def setUp(self):
        self.media_dir = TemporaryDirectory(prefix="idempotency-coverage-media-")
        self.addCleanup(self.media_dir.cleanup)
        settings_override = override_settings(MEDIA_ROOT=self.media_dir.name)
        settings_override.enable()
        self.addCleanup(settings_override.disable)

        User = get_user_model()
        self.user = User.objects.create_user(username="idem-user", password="pass")
        self.other_user = User.objects.create_user(username="idem-other", password="pass")
        self.workspace = Workspace.objects.create(owner=self.user, name="Idem", slug="idem")
        self.second_workspace = Workspace.objects.create(owner=self.user, name="Idem Two", slug="idem-two")
        self.other_workspace = Workspace.objects.create(owner=self.other_user, name="Other", slug="idem-other")
        self.meeting = Meeting.objects.create(workspace=self.workspace, title="Idempotency Meeting")
        self.second_meeting = Meeting.objects.create(workspace=self.second_workspace, title="Second Meeting")
        self.other_meeting = Meeting.objects.create(workspace=self.other_workspace, title="Other Meeting")
        self.client = Client(HTTP_HOST="localhost")
        self.client.login(username="idem-user", password="pass")
        self.client.post(f"/api/workspaces/{self.workspace.id}/switch/")

    def post_json(self, path: str, payload: dict, key: str = "idem-key", **extra):
        return self.client.post(path, data=json.dumps(payload), content_type="application/json", HTTP_IDEMPOTENCY_KEY=key, **extra)

    def audio_file(self, content: bytes = b"RIFF....WAVEfmt data"):
        return SimpleUploadedFile("chunk.wav", content, content_type="audio/wav")

    def test_command_replay_keeps_single_domain_job_outbox_and_enqueue(self):
        path = f"/api/meetings/{self.meeting.id}/commands/"
        payload = {"command_text": "summarize this meeting"}
        with patch("core.tasks.process_meeting_command.apply_async") as apply_async:
            with self.captureOnCommitCallbacks(execute=True):
                first = self.post_json(path, payload, key="command-replay")
                second = self.post_json(path, payload, key="command-replay")

        self.assertEqual(first.status_code, 202)
        self.assertEqual(second.status_code, 202)
        self.assertEqual(first.json()["id"], second.json()["id"])
        command = MeetingCommand.objects.get(id=first.json()["id"])
        self.assertEqual(MeetingCommand.objects.count(), 1)
        self.assertEqual(JobRun.objects.filter(job_type="command.process").count(), 1)
        self.assertEqual(OutboxEvent.objects.filter(event_type="meeting.command.queued").count(), 1)
        apply_async.assert_called_once_with(args=[str(command.id), str(command.job_id)], queue="llm")
        key = IdempotencyKey.objects.get(key="command-replay")
        self.assertEqual(key.response_status, 202)
        self.assertEqual(key.response_body["id"], str(command.id))

    def test_transcript_replay_keeps_single_segment_and_outbox(self):
        payload = {"meeting": str(self.meeting.id), "speaker": "A", "text": "Decision one", "start_ms": 0, "end_ms": 1000}
        first = self.post_json("/api/transcript-segments/", payload, key="transcript-replay")
        second = self.post_json("/api/transcript-segments/", payload, key="transcript-replay")

        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 201)
        self.assertEqual(first.json()["id"], second.json()["id"])
        self.assertEqual(TranscriptSegment.objects.count(), 1)
        self.assertEqual(OutboxEvent.objects.filter(event_type="transcript.segment.created").count(), 1)

    def test_audio_replay_keeps_single_chunk_job_file_outbox_and_enqueue(self):
        with patch("core.tasks.transcribe_audio_chunk.apply_async") as apply_async:
            with self.captureOnCommitCallbacks(execute=True):
                first = self.client.post(
                    "/api/audio-chunks/",
                    {"meeting": str(self.meeting.id), "start_ms": "0", "end_ms": "5000", "file": self.audio_file()},
                    HTTP_IDEMPOTENCY_KEY="audio-replay",
                )
                second = self.client.post(
                    "/api/audio-chunks/",
                    {"meeting": str(self.meeting.id), "start_ms": "0", "end_ms": "5000", "file": self.audio_file()},
                    HTTP_IDEMPOTENCY_KEY="audio-replay",
                )

        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 201)
        self.assertEqual(first.json()["id"], second.json()["id"])
        chunk = AudioChunk.objects.get(id=first.json()["id"])
        self.assertEqual(AudioChunk.objects.count(), 1)
        self.assertEqual(JobRun.objects.filter(job_type="stt.transcribe").count(), 1)
        self.assertEqual(OutboxEvent.objects.filter(event_type="audio_chunk.queued").count(), 1)
        self.assertTrue(Path(chunk.storage_path).exists())
        self.assertEqual(len([path for path in Path(settings.MEDIA_ROOT).rglob("*") if path.is_file()]), 1)
        apply_async.assert_called_once_with(args=[str(chunk.id), str(JobRun.objects.get(input__audio_chunk_id=str(chunk.id)).id)], queue="stt")

    def test_artifact_replay_keeps_single_artifact_job_outbox_and_enqueue(self):
        payload = {"meeting": str(self.meeting.id), "kind": "chart", "title": "Chart"}
        with patch("core.tasks.generate_artifact.apply_async") as apply_async:
            with self.captureOnCommitCallbacks(execute=True):
                first = self.post_json("/api/artifacts/", payload, key="artifact-replay")
                second = self.post_json("/api/artifacts/", payload, key="artifact-replay")

        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 201)
        self.assertEqual(first.json()["id"], second.json()["id"])
        artifact = GeneratedArtifact.objects.get(id=first.json()["id"])
        job = JobRun.objects.get(input__artifact_id=str(artifact.id))
        self.assertEqual(GeneratedArtifact.objects.count(), 1)
        self.assertEqual(JobRun.objects.filter(job_type="artifact.chart").count(), 1)
        self.assertEqual(OutboxEvent.objects.filter(event_type="artifact.queued").count(), 1)
        apply_async.assert_called_once_with(args=[str(artifact.id), str(job.id)], queue="artifacts")

    def test_generic_job_replay_for_generate_research_and_agentic_workflows(self):
        cases = [
            (f"/api/meetings/{self.meeting.id}/generate/", {"prompt": "Summarize", "purpose": "summary"}, "core.tasks.generate_with_ollama.apply_async", "llm.summary", "llm.queued"),
            (f"/api/meetings/{self.meeting.id}/research/", {"query": "cpu whisper", "max_results": 2}, "core.tasks.run_searxng_search.apply_async", "research.search", "research.queued"),
            (f"/api/meetings/{self.meeting.id}/agentic-workflows/", {"workflow_type": "war_room", "prompt": "Launch?"}, "core.tasks.run_agentic_workflow.apply_async", "agentic.war_room", "workflow.run.queued"),
        ]
        for index, (path, payload, patch_path, job_type, event_type) in enumerate(cases):
            with self.subTest(path=path):
                with patch(patch_path) as apply_async:
                    with self.captureOnCommitCallbacks(execute=True):
                        first = self.post_json(path, payload, key=f"generic-{index}")
                        second = self.post_json(path, payload, key=f"generic-{index}")
                self.assertEqual(first.status_code, 202)
                self.assertEqual(second.status_code, 202)
                self.assertEqual(first.json()["id"], second.json()["id"])
                self.assertEqual(JobRun.objects.filter(job_type=job_type).count(), 1)
                self.assertEqual(OutboxEvent.objects.filter(event_type=event_type).count(), 1)
                if job_type == "research.search":
                    self.assertEqual(ResearchTask.objects.count(), 1)
                    self.assertEqual(ResearchTask.objects.get().job_id, JobRun.objects.get(job_type=job_type).id)
                if job_type == "agentic.war_room":
                    self.assertEqual(WorkflowRun.objects.count(), 1)
                    self.assertEqual(str(WorkflowRun.objects.get().id), first.json()["id"])
                apply_async.assert_called_once()

    def test_json_and_multipart_conflicts_do_not_duplicate_work(self):
        command_path = f"/api/meetings/{self.meeting.id}/commands/"
        with patch("core.tasks.process_meeting_command.apply_async"):
            first = self.post_json(command_path, {"command_text": "summarize"}, key="conflict-json")
        conflict = self.post_json(command_path, {"command_text": "research"}, key="conflict-json")
        self.assertEqual(first.status_code, 202)
        self.assertEqual(conflict.status_code, 409)
        self.assertEqual(MeetingCommand.objects.count(), 1)

        with patch("core.tasks.transcribe_audio_chunk.apply_async"):
            audio_first = self.client.post(
                "/api/audio-chunks/",
                {"meeting": str(self.meeting.id), "start_ms": "0", "end_ms": "5000", "file": self.audio_file(b"same")},
                HTTP_IDEMPOTENCY_KEY="conflict-audio",
            )
        audio_conflict = self.client.post(
            "/api/audio-chunks/",
            {"meeting": str(self.meeting.id), "start_ms": "0", "end_ms": "5000", "file": self.audio_file(b"different")},
            HTTP_IDEMPOTENCY_KEY="conflict-audio",
        )
        self.assertEqual(audio_first.status_code, 201)
        self.assertEqual(audio_conflict.status_code, 409)
        self.assertEqual(AudioChunk.objects.count(), 1)
        self.assertEqual(len([path for path in Path(settings.MEDIA_ROOT).rglob("*") if path.is_file()]), 1)

    def test_missing_malformed_no_workspace_and_client_error_release(self):
        missing = self.client.post(
            f"/api/meetings/{self.meeting.id}/commands/",
            data=json.dumps({"command_text": "summarize"}),
            content_type="application/json",
        )
        malformed = self.client.post(
            f"/api/meetings/{self.meeting.id}/commands/",
            data=json.dumps({"command_text": "summarize"}),
            content_type="application/json",
            HTTP_IDEMPOTENCY_KEY="bad key",
        )
        no_workspace_client = Client(HTTP_HOST="localhost")
        no_workspace_client.login(username="idem-user", password="pass")
        no_workspace = no_workspace_client.post(
            f"/api/meetings/{self.meeting.id}/commands/",
            data=json.dumps({"command_text": "summarize"}),
            content_type="application/json",
            HTTP_IDEMPOTENCY_KEY="no-workspace",
        )
        invalid = self.post_json(f"/api/meetings/{self.meeting.id}/commands/", {"command_text": "   "}, key="client-error-release")
        with patch("core.tasks.process_meeting_command.apply_async"):
            corrected = self.post_json(f"/api/meetings/{self.meeting.id}/commands/", {"command_text": "summarize"}, key="client-error-release")

        self.assertEqual(missing.status_code, 428)
        self.assertEqual(malformed.status_code, 400)
        self.assertEqual(no_workspace.status_code, 400)
        self.assertEqual(invalid.status_code, 400)
        self.assertEqual(corrected.status_code, 202)
        self.assertFalse(IdempotencyKey.objects.filter(workspace__isnull=True).exists())

    def test_workspace_scope_and_active_workspace_mismatch(self):
        path = f"/api/meetings/{self.meeting.id}/commands/"
        with patch("core.tasks.process_meeting_command.apply_async"):
            first = self.post_json(path, {"command_text": "summarize"}, key="workspace-scope")
        self.client.post(f"/api/workspaces/{self.second_workspace.id}/switch/")
        mismatch = self.post_json(f"/api/meetings/{self.meeting.id}/commands/", {"command_text": "summarize"}, key="workspace-scope")
        with patch("core.tasks.process_meeting_command.apply_async"):
            second_workspace = self.post_json(f"/api/meetings/{self.second_meeting.id}/commands/", {"command_text": "summarize"}, key="workspace-scope")

        self.assertEqual(first.status_code, 202)
        self.assertEqual(mismatch.status_code, 403)
        self.assertEqual(second_workspace.status_code, 202)
        self.assertNotEqual(first.json()["id"], second_workspace.json()["id"])
        self.assertEqual(MeetingCommand.objects.count(), 2)
