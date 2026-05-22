from __future__ import annotations

from asgiref.sync import async_to_sync
from datetime import timedelta
from django.contrib.auth import get_user_model
from django.test import TransactionTestCase
from django.db import close_old_connections
from django.utils import timezone

from core.consumers import user_can_access_meeting
from core.models import GeneratedArtifact, Meeting, OutboxEvent, Workspace, WorkspaceMembership


class OutboxReplayResyncTests(TransactionTestCase):
    def setUp(self):
        User = get_user_model()
        self.owner = User.objects.create_user(username="replay-owner", password="pass")
        self.member = User.objects.create_user(username="replay-member", password="pass")
        self.other_user = User.objects.create_user(username="replay-other", password="pass")
        self.workspace = Workspace.objects.create(owner=self.owner, name="Replay", slug="replay")
        WorkspaceMembership.objects.create(workspace=self.workspace, user=self.member, role=WorkspaceMembership.Role.MEMBER)
        self.meeting = Meeting.objects.create(workspace=self.workspace, title="Replay Meeting")
        self.other_workspace = Workspace.objects.create(owner=self.other_user, name="Other Replay", slug="other-replay")
        self.other_meeting = Meeting.objects.create(workspace=self.other_workspace, title="Other")
        self.client.force_login(self.owner)

    def tearDown(self):
        close_old_connections()
        super().tearDown()

    def make_event(self, meeting=None, **overrides):
        meeting = meeting or self.meeting
        data = {
            "workspace": meeting.workspace,
            "meeting": meeting,
            "aggregate_type": "meeting",
            "aggregate_id": str(meeting.id),
            "event_type": "meeting.changed",
            "payload": {"meeting_id": str(meeting.id), "value": "event"},
        }
        data.update(overrides)
        return OutboxEvent.objects.create(**data)

    def test_snapshot_valid_cursor_returns_only_missed_events_in_order(self):
        first = self.make_event(event_type="meeting.first")
        second = self.make_event(event_type="meeting.second")
        third = self.make_event(event_type="meeting.third")

        response = self.client.get(f"/api/meetings/{self.meeting.id}/snapshot/?last_event_id={first.id}")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["replay_status"], "complete")
        self.assertFalse(body["has_more_events"])
        self.assertEqual([event["id"] for event in body["events"]], [str(second.id), str(third.id)])
        self.assertEqual(body["latest_event_id"], str(third.id))
        self.assertEqual(body["events"][0]["payload"]["meeting_id"], str(self.meeting.id))

    def test_snapshot_unknown_cursor_returns_snapshot_fallback_with_empty_events(self):
        latest = self.make_event(event_type="meeting.latest")
        wrong_scope = self.make_event(meeting=self.other_meeting, event_type="meeting.other")

        response = self.client.get(f"/api/meetings/{self.meeting.id}/snapshot/?last_event_id={wrong_scope.id}")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["meeting"]["id"], str(self.meeting.id))
        self.assertEqual(body["events"], [])
        self.assertEqual(body["replay_status"], "cursor_unknown")
        self.assertEqual(body["latest_event_id"], str(latest.id))

    def test_snapshot_truncated_replay_returns_first_page_and_latest_included_cursor(self):
        cursor = self.make_event(event_type="meeting.cursor")
        created_at = timezone.now() - timedelta(minutes=5)
        OutboxEvent.objects.filter(id=cursor.id).update(created_at=created_at)
        events = [self.make_event(event_type=f"meeting.event.{index}") for index in range(501)]

        response = self.client.get(f"/api/meetings/{self.meeting.id}/snapshot/?last_event_id={cursor.id}")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["replay_status"], "truncated")
        self.assertTrue(body["has_more_events"])
        self.assertEqual(len(body["events"]), 500)
        self.assertEqual(body["latest_event_id"], body["events"][-1]["id"])
        self.assertNotEqual(body["latest_event_id"], str(events[-1].id))

    def test_snapshot_replays_legacy_artifact_events_beyond_snapshot_artifact_page(self):
        artifacts = [
            GeneratedArtifact.objects.create(
                workspace=self.workspace,
                meeting=self.meeting,
                kind=GeneratedArtifact.Kind.MERMAID,
                title=f"Artifact {index}",
            )
            for index in range(51)
        ]
        old_artifact = artifacts[0]
        legacy_cursor = OutboxEvent.objects.create(
            workspace=self.workspace,
            aggregate_type="artifact",
            aggregate_id=str(old_artifact.id),
            event_type="artifact.cursor",
            payload={"artifact_id": str(old_artifact.id)},
        )
        missed = OutboxEvent.objects.create(
            workspace=self.workspace,
            aggregate_type="artifact",
            aggregate_id=str(old_artifact.id),
            event_type="artifact.missed",
            payload={"artifact_id": str(old_artifact.id)},
        )

        response = self.client.get(f"/api/meetings/{self.meeting.id}/snapshot/?last_event_id={legacy_cursor.id}")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["replay_status"], "complete")
        self.assertEqual([event["id"] for event in body["events"]], [str(missed.id)])

    def test_snapshot_replays_failed_dead_letter_and_unpublished_events(self):
        cursor = self.make_event(event_type="meeting.cursor")
        failed = self.make_event(event_type="meeting.failed", status=OutboxEvent.Status.FAILED, last_error="offline")
        dead = self.make_event(event_type="meeting.dead", status=OutboxEvent.Status.DEAD_LETTER, dead_lettered_at=timezone.now())
        pending = self.make_event(event_type="meeting.pending", status=OutboxEvent.Status.PENDING)

        response = self.client.get(f"/api/meetings/{self.meeting.id}/snapshot/?last_event_id={cursor.id}")

        self.assertEqual(response.status_code, 200)
        event_ids = [event["id"] for event in response.json()["events"]]
        self.assertEqual(event_ids, [str(failed.id), str(dead.id), str(pending.id)])

    def test_websocket_access_allows_member_and_rejects_non_member(self):
        self.assertTrue(async_to_sync(user_can_access_meeting)(self.owner, self.meeting.id))
        self.assertTrue(async_to_sync(user_can_access_meeting)(self.member, self.meeting.id))
        self.assertFalse(async_to_sync(user_can_access_meeting)(self.other_user, self.meeting.id))
