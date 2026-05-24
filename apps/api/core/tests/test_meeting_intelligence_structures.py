from __future__ import annotations

import json

from django.contrib.auth import get_user_model
from django.test import Client, TestCase

from core.models import ActionItem, Meeting, MeetingDecision, OutboxEvent, TranscriptSegment, Workspace


class MeetingIntelligenceStructureTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.user = User.objects.create_user(username="intel-user", password="pass")
        self.other_user = User.objects.create_user(username="intel-other", password="pass")
        self.workspace = Workspace.objects.create(owner=self.user, name="Intel", slug="intel")
        self.other_workspace = Workspace.objects.create(owner=self.other_user, name="Other Intel", slug="other-intel")
        self.meeting = Meeting.objects.create(workspace=self.workspace, title="Intel Meeting")
        self.other_meeting = Meeting.objects.create(workspace=self.other_workspace, title="Other Meeting")
        self.segment = TranscriptSegment.objects.create(
            workspace=self.workspace,
            meeting=self.meeting,
            speaker="Alex",
            text="We decided to ship the CPU provider path.",
        )
        self.other_segment = TranscriptSegment.objects.create(
            workspace=self.other_workspace,
            meeting=self.other_meeting,
            text="Other workspace text.",
        )
        self.client = Client(HTTP_HOST="localhost")
        self.client.login(username="intel-user", password="pass")
        self.client.post(f"/api/workspaces/{self.workspace.id}/switch/")

    def post_json(self, path: str, payload: dict, **extra):
        return self.client.post(path, data=json.dumps(payload), content_type="application/json", **extra)

    def test_create_decision_records_workspace_event_and_snapshot(self):
        payload = {
            "workspace": str(self.other_workspace.id),
            "meeting": str(self.meeting.id),
            "transcript_segment": str(self.segment.id),
            "title": "Ship CPU provider path",
            "description": "Bounded local providers are acceptable for MVP.",
            "decided_by": "Alex",
        }
        response = self.post_json(
            "/api/decisions/",
            payload,
            HTTP_IDEMPOTENCY_KEY="decision-create",
        )

        self.assertEqual(response.status_code, 201)
        decision = MeetingDecision.objects.get(id=response.json()["id"])
        self.assertEqual(decision.workspace, self.workspace)
        self.assertEqual(decision.meeting, self.meeting)
        self.assertEqual(decision.transcript_segment, self.segment)
        self.assertEqual(decision.status, MeetingDecision.Status.ACCEPTED)
        event = OutboxEvent.objects.get(event_type="decision.created")
        self.assertEqual(event.payload["meeting_id"], str(self.meeting.id))
        self.assertEqual(event.payload["decision_id"], str(decision.id))

        replay = self.post_json(
            "/api/decisions/",
            payload,
            HTTP_IDEMPOTENCY_KEY="decision-create",
        )
        self.assertEqual(replay.status_code, 201)
        self.assertEqual(replay.json()["id"], str(decision.id))
        self.assertEqual(MeetingDecision.objects.count(), 1)
        self.assertEqual(OutboxEvent.objects.filter(event_type="decision.created").count(), 1)

        snapshot = self.client.get(f"/api/meetings/{self.meeting.id}/snapshot/")
        self.assertEqual(snapshot.status_code, 200)
        body = snapshot.json()
        self.assertEqual(body["decisions"][0]["id"], str(decision.id))
        self.assertEqual(body["decisions"][0]["title"], "Ship CPU provider path")
        self.assertIn("decision.created", {event["event_type"] for event in body["events"]})

    def test_create_action_item_records_owner_due_placeholder_and_snapshot(self):
        payload = {
            "meeting": str(self.meeting.id),
            "transcript_segment": str(self.segment.id),
            "title": "Prepare provider smoke notes",
            "description": "Document degraded provider behavior.",
            "owner_label": "Maya",
            "due_at": "2026-05-20T12:00:00Z",
        }
        response = self.post_json(
            "/api/action-items/",
            payload,
            HTTP_IDEMPOTENCY_KEY="action-create",
        )

        self.assertEqual(response.status_code, 201)
        item = ActionItem.objects.get(id=response.json()["id"])
        self.assertEqual(item.workspace, self.workspace)
        self.assertEqual(item.status, ActionItem.Status.OPEN)
        self.assertEqual(item.owner_label, "Maya")
        self.assertIsNotNone(item.due_at)
        event = OutboxEvent.objects.get(event_type="action_item.created")
        self.assertEqual(event.payload["meeting_id"], str(self.meeting.id))
        self.assertEqual(event.payload["action_item_id"], str(item.id))
        replay = self.post_json(
            "/api/action-items/",
            payload,
            HTTP_IDEMPOTENCY_KEY="action-create",
        )
        self.assertEqual(replay.status_code, 201)
        self.assertEqual(replay.json()["id"], str(item.id))
        self.assertEqual(ActionItem.objects.count(), 1)
        self.assertEqual(OutboxEvent.objects.filter(event_type="action_item.created").count(), 1)

        snapshot = self.client.get(f"/api/meetings/{self.meeting.id}/snapshot/")
        body = snapshot.json()
        self.assertEqual(body["action_items"][0]["id"], str(item.id))
        self.assertEqual(body["action_items"][0]["owner_label"], "Maya")
        self.assertIn("action_item.created", {event["event_type"] for event in body["events"]})

    def test_intelligence_create_rejects_cross_workspace_meeting_and_segment(self):
        decision = self.post_json("/api/decisions/", {"meeting": str(self.other_meeting.id), "title": "No leak"})
        action = self.post_json("/api/action-items/", {"meeting": str(self.other_meeting.id), "title": "No leak"})
        bad_decision_segment = self.post_json(
            "/api/decisions/",
            {"meeting": str(self.meeting.id), "transcript_segment": str(self.other_segment.id), "title": "No segment leak"},
        )
        bad_action_segment = self.post_json(
            "/api/action-items/",
            {"meeting": str(self.meeting.id), "transcript_segment": str(self.other_segment.id), "title": "No action leak"},
        )

        self.assertEqual(decision.status_code, 403)
        self.assertEqual(action.status_code, 403)
        self.assertEqual(bad_decision_segment.status_code, 403)
        self.assertEqual(bad_action_segment.status_code, 403)

    def test_complete_action_item_updates_status_notes_and_emits_event(self):
        item = ActionItem.objects.create(workspace=self.workspace, meeting=self.meeting, title="Action")

        response = self.post_json(
            f"/api/action-items/{item.id}/complete/",
            {"status": "done", "completion_notes": "Wrapped and shared."},
        )

        self.assertEqual(response.status_code, 200)
        item.refresh_from_db()
        self.assertEqual(item.status, ActionItem.Status.DONE)
        self.assertIsNotNone(item.completed_at)
        self.assertEqual(item.metadata["completion_notes"], "Wrapped and shared.")
        event = OutboxEvent.objects.get(event_type="action_item.completed")
        self.assertEqual(event.payload["action_item"]["status"], ActionItem.Status.DONE)
        self.assertEqual(event.payload["action_item"]["metadata"]["completion_notes"], "Wrapped and shared.")

    def test_complete_action_item_rejects_cross_workspace_access(self):
        item = ActionItem.objects.create(workspace=self.other_workspace, meeting=self.other_meeting, title="Foreign")

        response = self.post_json(
            f"/api/action-items/{item.id}/complete/",
            {"status": "done", "completion_notes": "Nope"},
        )

        self.assertEqual(response.status_code, 404)

    def test_complete_action_item_preserves_existing_notes_when_omitted(self):
        item = ActionItem.objects.create(
            workspace=self.workspace,
            meeting=self.meeting,
            title="Action",
            status=ActionItem.Status.OPEN,
            metadata={"completion_notes": "Already documented."},
        )

        first = self.post_json(
            f"/api/action-items/{item.id}/complete/",
            {"status": "done", "completion_notes": "Already documented."},
        )
        second = self.post_json(
            f"/api/action-items/{item.id}/complete/",
            {"status": "done"},
        )

        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 200)
        item.refresh_from_db()
        self.assertEqual(item.metadata["completion_notes"], "Already documented.")
        self.assertEqual(OutboxEvent.objects.filter(event_type="action_item.completed").count(), 1)

    def test_complete_action_item_rejects_non_done_status(self):
        item = ActionItem.objects.create(workspace=self.workspace, meeting=self.meeting, title="Action")

        response = self.post_json(
            f"/api/action-items/{item.id}/complete/",
            {"status": "in_progress"},
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["status"][0], "Only 'done' is allowed for this endpoint.")

    def test_intelligence_patch_is_not_enabled_until_update_events_exist(self):
        decision = MeetingDecision.objects.create(workspace=self.workspace, meeting=self.meeting, title="First")
        action = ActionItem.objects.create(workspace=self.workspace, meeting=self.meeting, title="Action")

        decision_response = self.client.patch(
            f"/api/decisions/{decision.id}/",
            data=json.dumps({"title": "Changed"}),
            content_type="application/json",
        )
        action_response = self.client.patch(
            f"/api/action-items/{action.id}/",
            data=json.dumps({"title": "Changed"}),
            content_type="application/json",
        )

        self.assertEqual(decision_response.status_code, 405)
        self.assertEqual(action_response.status_code, 405)

    def test_intelligence_lists_filter_by_meeting(self):
        other_local_meeting = Meeting.objects.create(workspace=self.workspace, title="Other Local")
        first = MeetingDecision.objects.create(workspace=self.workspace, meeting=self.meeting, title="First")
        MeetingDecision.objects.create(workspace=self.workspace, meeting=other_local_meeting, title="Second")
        action = ActionItem.objects.create(workspace=self.workspace, meeting=self.meeting, title="Action")
        ActionItem.objects.create(workspace=self.workspace, meeting=other_local_meeting, title="Other Action")

        decisions = self.client.get(f"/api/decisions/?meeting={self.meeting.id}")
        actions = self.client.get(f"/api/action-items/?meeting={self.meeting.id}")

        self.assertEqual([item["id"] for item in decisions.json()], [str(first.id)])
        self.assertEqual([item["id"] for item in actions.json()], [str(action.id)])
