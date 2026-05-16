from __future__ import annotations

import json
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone

from core.models import AudioChunk, Meeting, Workspace


class MediaRetentionCommandTests(TestCase):
    def setUp(self):
        self.temp_media = TemporaryDirectory(prefix="meeting-ai-retention-")
        self.override = override_settings(MEDIA_ROOT=self.temp_media.name)
        self.override.enable()

        user = get_user_model().objects.create_user(username="retention", password="pass")
        self.workspace = Workspace.objects.create(owner=user, name="Retention", slug="retention")
        self.ended_meeting = Meeting.objects.create(
            workspace=self.workspace,
            title="Ended",
            status=Meeting.Status.ENDED,
            ended_at=timezone.now() - timezone.timedelta(days=40),
        )
        self.active_meeting = Meeting.objects.create(workspace=self.workspace, title="Active")

    def tearDown(self):
        self.override.disable()
        self.temp_media.cleanup()

    def make_chunk(self, *, meeting: Meeting, age_days: int, name: str = "chunk.wav") -> tuple[AudioChunk, Path]:
        path = Path(self.temp_media.name) / "audio_chunks" / str(meeting.id) / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(b"RIFF test audio")
        chunk = AudioChunk.objects.create(
            workspace=self.workspace,
            meeting=meeting,
            storage_path=str(path),
            status="transcribed",
        )
        AudioChunk.objects.filter(id=chunk.id).update(created_at=timezone.now() - timezone.timedelta(days=age_days))
        chunk.refresh_from_db()
        return chunk, path

    def run_command(self, *args: str) -> dict:
        stdout = StringIO()
        call_command("media_retention", *args, stdout=stdout)
        return json.loads(stdout.getvalue())

    def test_dry_run_reports_old_audio_without_deleting_file(self):
        _chunk, path = self.make_chunk(meeting=self.ended_meeting, age_days=45)

        result = self.run_command("--days", "30")

        self.assertTrue(result["dry_run"])
        self.assertEqual(result["eligible_count"], 1)
        self.assertEqual(result["deleted_count"], 0)
        self.assertTrue(path.exists())

    def test_apply_deletes_eligible_old_ended_meeting_audio(self):
        chunk, path = self.make_chunk(meeting=self.ended_meeting, age_days=45)

        result = self.run_command("--apply", "--days", "30")

        self.assertFalse(result["dry_run"])
        self.assertEqual(result["eligible_count"], 1)
        self.assertEqual(result["deleted_count"], 1)
        self.assertFalse(path.exists())
        chunk.refresh_from_db()
        self.assertEqual(chunk.storage_path, "")
        self.assertEqual(chunk.status, "purged")

    def test_recent_audio_is_skipped(self):
        _chunk, path = self.make_chunk(meeting=self.ended_meeting, age_days=2)

        result = self.run_command("--apply", "--days", "30")

        self.assertEqual(result["eligible_count"], 0)
        self.assertEqual(result["deleted_count"], 0)
        self.assertTrue(path.exists())

    def test_active_meeting_audio_is_skipped_unless_include_active_passed(self):
        chunk, path = self.make_chunk(meeting=self.active_meeting, age_days=45)

        skipped = self.run_command("--apply", "--days", "30")

        self.assertEqual(skipped["eligible_count"], 0)
        self.assertEqual(skipped["deleted_count"], 0)
        self.assertEqual(skipped["skipped_count"], 1)
        self.assertTrue(path.exists())

        included = self.run_command("--apply", "--days", "30", "--include-active")

        self.assertEqual(included["eligible_count"], 1)
        self.assertEqual(included["deleted_count"], 1)
        self.assertFalse(path.exists())
        chunk.refresh_from_db()
        self.assertEqual(chunk.status, "purged")
