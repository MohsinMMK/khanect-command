from __future__ import annotations

from pathlib import Path
from tempfile import mkdtemp
from types import SimpleNamespace
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase, override_settings

from core.models import AudioChunk, JobRun, Meeting, OutboxEvent, ProviderHealth, TranscriptSegment, Workspace
from core.providers import FasterWhisperProvider, ProviderResult
from core.tasks import transcribe_audio_chunk


@override_settings(MEDIA_ROOT=mkdtemp(prefix="meeting-ai-test-media-"))
class AudioChunkApiTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.alice = User.objects.create_user(username="audio-alice", password="pass")
        self.bob = User.objects.create_user(username="audio-bob", password="pass")
        self.workspace = Workspace.objects.create(owner=self.alice, name="Audio", slug="audio")
        self.other_workspace = Workspace.objects.create(owner=self.bob, name="Other Audio", slug="other-audio")
        self.meeting = Meeting.objects.create(workspace=self.workspace, title="Audio Meeting")
        self.other_meeting = Meeting.objects.create(workspace=self.other_workspace, title="Other Meeting")
        self.client = Client(HTTP_HOST="localhost")
        self.client.login(username="audio-alice", password="pass")
        self.client.post(f"/api/workspaces/{self.workspace.id}/switch/")

    def audio_file(self):
        return SimpleUploadedFile("chunk.wav", b"RIFF....WAVEfmt data", content_type="audio/wav")

    @patch("core.tasks.transcribe_audio_chunk.apply_async")
    def test_audio_chunk_upload_stores_file_and_queues_stt_job(self, apply_async):
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post(
                "/api/audio-chunks/",
                {"meeting": str(self.meeting.id), "start_ms": "0", "end_ms": "5000", "file": self.audio_file()},
                HTTP_IDEMPOTENCY_KEY="audio-happy",
            )

        self.assertEqual(response.status_code, 201)
        chunk = AudioChunk.objects.get(id=response.json()["id"])
        self.assertEqual(chunk.workspace, self.workspace)
        self.assertEqual(chunk.meeting, self.meeting)
        self.assertEqual(chunk.status, "queued")
        self.assertTrue(Path(chunk.storage_path).exists())
        job = JobRun.objects.get(input__audio_chunk_id=str(chunk.id))
        self.assertEqual(job.job_type, "stt.transcribe")
        self.assertEqual(job.provider, "faster-whisper")
        apply_async.assert_called_once_with(args=[str(chunk.id), str(job.id)], queue="stt")
        self.assertTrue(OutboxEvent.objects.filter(event_type="audio_chunk.queued", payload__audio_chunk_id=str(chunk.id)).exists())

    def test_audio_chunk_upload_rejects_cross_workspace_meeting(self):
        response = self.client.post(
            "/api/audio-chunks/",
            {"meeting": str(self.other_meeting.id), "start_ms": "0", "end_ms": "5000", "file": self.audio_file()},
            HTTP_IDEMPOTENCY_KEY="audio-cross-workspace",
        )

        self.assertEqual(response.status_code, 403)

    def test_audio_chunk_upload_rejects_ended_meeting(self):
        self.meeting.status = Meeting.Status.ENDED
        self.meeting.save(update_fields=["status"])

        response = self.client.post(
            "/api/audio-chunks/",
            {"meeting": str(self.meeting.id), "start_ms": "0", "end_ms": "5000", "file": self.audio_file()},
            HTTP_IDEMPOTENCY_KEY="audio-ended-meeting",
        )

        self.assertEqual(response.status_code, 400)


class AudioTranscriptionTaskTests(TestCase):
    def setUp(self):
        user = get_user_model().objects.create_user(username="stt-worker", password="pass")
        self.workspace = Workspace.objects.create(owner=user, name="STT", slug="stt")
        self.meeting = Meeting.objects.create(workspace=self.workspace, title="STT Meeting")
        self.chunk = AudioChunk.objects.create(
            workspace=self.workspace,
            meeting=self.meeting,
            storage_path="/tmp/test-audio.wav",
            start_ms=1000,
            end_ms=6000,
        )
        self.job = JobRun.objects.create(
            workspace=self.workspace,
            job_type="stt.transcribe",
            provider="faster-whisper",
            input={"audio_chunk_id": str(self.chunk.id), "meeting_id": str(self.meeting.id)},
        )

    @patch("core.tasks.FasterWhisperProvider")
    def test_transcribe_audio_chunk_creates_transcript_and_marks_provider_healthy(self, provider_cls):
        provider_cls.return_value.transcribe_chunk.return_value = ProviderResult(
            True,
            {
                "text": "We should ship the audio path.",
                "language": "en",
                "language_probability": 0.99,
                "segments": [{"start": 0.0, "end": 4.0, "text": "We should ship the audio path."}],
            },
        )

        result = transcribe_audio_chunk(str(self.chunk.id), str(self.job.id))

        self.chunk.refresh_from_db()
        self.job.refresh_from_db()
        segment = TranscriptSegment.objects.get(meeting=self.meeting, source="audio_chunk")
        self.assertEqual(segment.text, "We should ship the audio path.")
        self.assertEqual(segment.start_ms, 1000)
        self.assertEqual(segment.end_ms, 5000)  # 1000ms offset + 4000ms segment duration
        self.assertEqual(segment.speaker, "Speaker 0")  # single speaker turn
        self.assertEqual(self.chunk.status, "transcribed")
        self.assertEqual(self.job.status, JobRun.Status.SUCCEEDED)
        self.assertEqual(self.job.output["transcript_segment_id"], str(segment.id))
        self.assertEqual(result["transcript_segment_id"], str(segment.id))
        self.assertEqual(ProviderHealth.objects.get(provider="faster-whisper").status, ProviderHealth.Status.OK)

    @patch("core.tasks.FasterWhisperProvider")
    def test_diarization_creates_multiple_segments_for_multiple_speakers(self, provider_cls):
        provider_cls.return_value.transcribe_chunk.return_value = ProviderResult(
            True,
            {
                "text": "Hello. Good morning. Yes, let us begin.",
                "language": "en",
                "language_probability": 0.98,
                "segments": [
                    {"start": 0.0, "end": 1.0, "text": "Hello."},
                    {"start": 1.2, "end": 2.5, "text": "Good morning."},
                    {"start": 5.0, "end": 6.0, "text": "Yes, let us begin."},
                ],
            },
        )

        result = transcribe_audio_chunk(str(self.chunk.id), str(self.job.id))

        self.chunk.refresh_from_db()
        segments = TranscriptSegment.objects.filter(
            meeting=self.meeting, source="audio_chunk"
        ).order_by("start_ms")
        self.assertEqual(len(segments), 2)
        self.assertEqual(segments[0].speaker, "Speaker 0")
        self.assertEqual(segments[0].text, "Hello. Good morning.")
        self.assertEqual(segments[1].speaker, "Speaker 1")
        self.assertEqual(segments[1].text, "Yes, let us begin.")
        self.assertEqual(len(result["created_segments"]), 2)
        self.assertEqual(result["created_segments"][0]["speaker"], "Speaker 0")
        self.assertEqual(result["created_segments"][1]["speaker"], "Speaker 1")

    @patch("core.tasks.FasterWhisperProvider")
    def test_transcribe_audio_chunk_failure_updates_chunk_job_and_provider_health(self, provider_cls):
        provider_cls.return_value.transcribe_chunk.return_value = ProviderResult(False, {}, "model timed out")

        with self.assertRaises(RuntimeError):
            transcribe_audio_chunk(str(self.chunk.id), str(self.job.id))

        self.chunk.refresh_from_db()
        self.job.refresh_from_db()
        self.assertEqual(self.chunk.status, "failed")
        self.assertEqual(self.chunk.last_error, "model timed out")
        self.assertEqual(self.job.status, JobRun.Status.FAILED)
        self.assertEqual(self.job.last_error, "model timed out")
        self.assertEqual(ProviderHealth.objects.get(provider="faster-whisper").status, ProviderHealth.Status.DEGRADED)
        event = OutboxEvent.objects.get(event_type="stt.failed")
        self.assertEqual(event.payload["audio_chunk_id"], str(self.chunk.id))
        self.assertEqual(event.payload["meeting_id"], str(self.meeting.id))


class FasterWhisperProviderRetryTests(TestCase):
    def test_transcribe_chunk_retries_transient_provider_errors(self):
        calls = {"count": 0}

        class FakeWhisperModel:
            def __init__(self, *args, **kwargs):
                pass

            def transcribe(self, *args, **kwargs):
                calls["count"] += 1
                if calls["count"] == 1:
                    raise RuntimeError("temporary model failure")
                segment = SimpleNamespace(start=0.0, end=1.0, text=" recovered ")
                info = SimpleNamespace(language="en", language_probability=0.9, duration=1.0)
                return [segment], info

        with patch.dict("sys.modules", {"faster_whisper": SimpleNamespace(WhisperModel=FakeWhisperModel)}):
            result = FasterWhisperProvider(max_retries=1).transcribe_chunk("/tmp/audio.wav")

        self.assertTrue(result.ok)
        self.assertEqual(result.data["text"], "recovered")
        self.assertEqual(calls["count"], 2)
