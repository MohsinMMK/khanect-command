from __future__ import annotations

import json
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import Client, TestCase

from core.models import GeneratedArtifact, JobRun, Meeting, OutboxEvent, TranscriptSegment, Workspace
from core.tasks import generate_artifact


class MeetingDashboardTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.alice = User.objects.create_user(username="dash-alice", password="pass", email="alice@example.com")
        self.bob = User.objects.create_user(username="dash-bob", password="pass", email="bob@example.com")
        self.workspace = Workspace.objects.create(owner=self.alice, name="Dashboard", slug="dashboard")
        self.other_workspace = Workspace.objects.create(owner=self.bob, name="Other", slug="other-dashboard")
        self.client = Client(HTTP_HOST="localhost")
        self.client.login(username="dash-alice", password="pass")
        self.client.post(f"/api/workspaces/{self.workspace.id}/switch/")

    def post_json(self, path, payload, **headers):
        return self.client.post(path, data=json.dumps(payload), content_type="application/json", **headers)

    def test_create_list_end_snapshot_flow(self):
        create = self.post_json("/api/meetings/", {"title": "Dashboard Meeting"}, HTTP_IDEMPOTENCY_KEY="dash-create")
        self.assertEqual(create.status_code, 201)
        meeting_id = create.json()["id"]

        replay = self.post_json("/api/meetings/", {"title": "Dashboard Meeting"}, HTTP_IDEMPOTENCY_KEY="dash-create")
        self.assertEqual(replay.status_code, 201)
        self.assertEqual(replay.json()["id"], meeting_id)
        self.assertEqual(Meeting.objects.filter(title="Dashboard Meeting").count(), 1)

        listing = self.client.get("/api/meetings/")
        self.assertContains(listing, "Dashboard Meeting")

        end = self.client.post(f"/api/meetings/{meeting_id}/end/")
        self.assertEqual(end.status_code, 200)
        self.assertEqual(end.json()["status"], "ended")
        self.assertTrue(OutboxEvent.objects.filter(event_type="meeting.ended", aggregate_id=meeting_id).exists())

        snapshot = self.client.get(f"/api/meetings/{meeting_id}/snapshot/")
        self.assertEqual(snapshot.status_code, 200)
        self.assertEqual(snapshot.json()["meeting"]["status"], "ended")
        self.assertIn("jobs", snapshot.json())

    def test_transcript_creates_segment_outbox_and_snapshot(self):
        meeting = Meeting.objects.create(workspace=self.workspace, title="Transcript Meeting")
        response = self.post_json(
            "/api/transcript-segments/",
            {"meeting": str(meeting.id), "speaker": "Alice", "text": "Ship dashboard UX."},
            HTTP_IDEMPOTENCY_KEY="dash-segment",
        )
        self.assertEqual(response.status_code, 201)
        segment_id = response.json()["id"]
        self.assertEqual(TranscriptSegment.objects.get(id=segment_id).workspace, self.workspace)
        event = OutboxEvent.objects.get(event_type="transcript.segment.created", aggregate_id=str(meeting.id))
        self.assertEqual(event.payload["segment"]["id"], segment_id)

        snapshot = self.client.get(f"/api/meetings/{meeting.id}/snapshot/")
        self.assertEqual(len(snapshot.json()["segments"]), 1)
        self.assertEqual(snapshot.json()["segments"][0]["id"], segment_id)

    def test_ended_meeting_rejects_new_transcript(self):
        meeting = Meeting.objects.create(workspace=self.workspace, title="Ended", status=Meeting.Status.ENDED)
        response = self.post_json("/api/transcript-segments/", {"meeting": str(meeting.id), "text": "Too late"}, HTTP_IDEMPOTENCY_KEY="ended-transcript")
        self.assertEqual(response.status_code, 400)

    def test_artifact_job_and_events_visible_in_snapshot(self):
        meeting = Meeting.objects.create(workspace=self.workspace, title="Artifact Meeting")
        with patch("core.tasks.generate_artifact.apply_async"):
            with self.captureOnCommitCallbacks(execute=True):
                response = self.post_json(
                    "/api/artifacts/",
                    {"meeting": str(meeting.id), "kind": "chart", "title": "Chart"},
                    HTTP_IDEMPOTENCY_KEY="dash-artifact",
                )
        self.assertEqual(response.status_code, 201)
        artifact = GeneratedArtifact.objects.get(id=response.json()["id"])
        job = JobRun.objects.get(input__artifact_id=str(artifact.id))
        generate_artifact(str(artifact.id), str(job.id))

        snapshot = self.client.get(f"/api/meetings/{meeting.id}/snapshot/")
        data = snapshot.json()
        self.assertEqual(data["artifacts"][0]["id"], str(artifact.id))
        self.assertEqual(data["jobs"][0]["id"], str(job.id))
        event_types = {event["event_type"] for event in data["events"]}
        self.assertIn("artifact.queued", event_types)
        self.assertIn("artifact.ready", event_types)

        jobs = self.client.get(f"/api/jobs/?meeting={meeting.id}")
        self.assertEqual(jobs.status_code, 200)
        self.assertEqual(jobs.json()[0]["id"], str(job.id))

    def test_cross_user_snapshot_end_and_artifact_are_denied(self):
        other_meeting = Meeting.objects.create(workspace=self.other_workspace, title="Other")
        for method, path in [
            (self.client.get, f"/api/meetings/{other_meeting.id}/snapshot/"),
            (self.client.post, f"/api/meetings/{other_meeting.id}/end/"),
        ]:
            response = method(path)
            self.assertEqual(response.status_code, 404)

        artifact = self.post_json("/api/artifacts/", {"meeting": str(other_meeting.id), "kind": "chart", "title": "Nope"}, HTTP_IDEMPOTENCY_KEY="dash-cross-artifact")
        self.assertEqual(artifact.status_code, 403)
