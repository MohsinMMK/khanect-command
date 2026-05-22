from __future__ import annotations

from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from django.utils import timezone

from core.models import Meeting, OutboxEvent, Workspace
from core.outbox import dispatch_event, dispatch_pending_events, serialize_event
from core.status import build_status
from core.tasks import dispatch_outbox_events


class RecordingLayer:
    def __init__(self):
        self.messages = []

    async def group_send(self, group, message):
        self.messages.append((group, message))


class FailingLayer:
    async def group_send(self, group, message):
        raise RuntimeError("channels offline secret detail")


class OutboxDispatcherTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.user = User.objects.create_user(username="outbox-user", password="pass")
        self.workspace = Workspace.objects.create(owner=self.user, name="Outbox", slug="outbox")
        self.meeting = Meeting.objects.create(workspace=self.workspace, title="Outbox Meeting")

    def make_event(self, **overrides):
        data = {
            "workspace": self.workspace,
            "aggregate_type": "meeting",
            "aggregate_id": str(self.meeting.id),
            "event_type": "meeting.changed",
            "payload": {"meeting_id": str(self.meeting.id), "value": "same-shape"},
        }
        data.update(overrides)
        return OutboxEvent.objects.create(**data)

    def test_dispatch_event_marks_published_and_preserves_payload_shape(self):
        event = self.make_event()
        layer = RecordingLayer()

        with patch("core.outbox.get_channel_layer", return_value=layer):
            sent = dispatch_event(event)

        event.refresh_from_db()
        self.assertTrue(sent)
        self.assertEqual(event.attempts, 1)
        self.assertEqual(event.status, OutboxEvent.Status.PUBLISHED)
        self.assertIsNotNone(event.published_at)
        self.assertEqual(event.last_error, "")
        self.assertEqual(layer.messages[0][0], f"meeting_{self.meeting.id}")
        self.assertEqual(layer.messages[0][1]["type"], "meeting.event")
        sent_payload = layer.messages[0][1]["payload"]
        self.assertEqual(set(sent_payload.keys()), set(serialize_event(event).keys()))
        self.assertEqual(sent_payload["type"], "event")
        self.assertEqual(sent_payload["id"], str(event.id))
        self.assertIsNone(sent_payload["published_at"])
        self.assertEqual(sent_payload["payload"]["value"], "same-shape")

    def test_dispatch_event_failure_records_last_error(self):
        event = self.make_event()

        with patch("core.outbox.get_channel_layer", return_value=FailingLayer()):
            sent = dispatch_event(event)

        event.refresh_from_db()
        self.assertFalse(sent)
        self.assertEqual(event.attempts, 1)
        self.assertEqual(event.status, OutboxEvent.Status.FAILED)
        self.assertIsNone(event.published_at)
        self.assertIsNotNone(event.next_attempt_at)
        self.assertIn("channels offline", event.last_error)

    def test_dispatch_pending_events_respects_limit(self):
        first = self.make_event(event_type="meeting.first")
        second = self.make_event(event_type="meeting.second")

        with patch("core.outbox.get_channel_layer", return_value=RecordingLayer()):
            summary = dispatch_pending_events(limit=1)

        first.refresh_from_db()
        second.refresh_from_db()
        self.assertEqual(summary, {"attempted": 1, "sent": 1, "failed": 0, "dead_lettered": 0})
        self.assertIsNotNone(first.published_at)
        self.assertEqual(first.status, OutboxEvent.Status.PUBLISHED)
        self.assertEqual(second.status, OutboxEvent.Status.PENDING)
        self.assertIsNone(second.published_at)

    def test_failed_event_retries_with_same_event_identity(self):
        event = self.make_event(status=OutboxEvent.Status.FAILED, attempts=1, next_attempt_at=timezone.now() - timedelta(seconds=1), last_error="temporary")
        layer = RecordingLayer()

        with patch("core.outbox.get_channel_layer", return_value=layer):
            summary = dispatch_pending_events(limit=10)

        event.refresh_from_db()
        self.assertEqual(summary, {"attempted": 1, "sent": 1, "failed": 0, "dead_lettered": 0})
        self.assertEqual(event.attempts, 2)
        self.assertEqual(event.status, OutboxEvent.Status.PUBLISHED)
        self.assertEqual(layer.messages[0][1]["payload"]["id"], str(event.id))
        self.assertEqual(layer.messages[0][1]["payload"]["payload"], {"meeting_id": str(self.meeting.id), "value": "same-shape"})

    def test_max_attempt_failure_dead_letters_and_excludes_from_auto_dispatch(self):
        event = self.make_event(attempts=4, max_attempts=5)

        with patch("core.outbox.get_channel_layer", return_value=FailingLayer()):
            summary = dispatch_pending_events(limit=10)

        event.refresh_from_db()
        self.assertEqual(summary, {"attempted": 1, "sent": 0, "failed": 0, "dead_lettered": 1})
        self.assertEqual(event.attempts, 5)
        self.assertEqual(event.status, OutboxEvent.Status.DEAD_LETTER)
        self.assertIsNotNone(event.dead_lettered_at)

        with patch("core.outbox.get_channel_layer", return_value=RecordingLayer()):
            second = dispatch_pending_events(limit=10)
        self.assertEqual(second, {"attempted": 0, "sent": 0, "failed": 0, "dead_lettered": 0})

    def test_celery_task_returns_json_safe_summary(self):
        self.make_event()

        with patch("core.outbox.get_channel_layer", return_value=RecordingLayer()):
            summary = dispatch_outbox_events(limit=10)

        self.assertEqual(summary["attempted"], 1)
        self.assertEqual(summary["sent"], 1)
        self.assertEqual(summary["failed"], 0)
        self.assertEqual(summary["dead_lettered"], 0)

    @override_settings(OUTBOX_BACKLOG_DEGRADED_AFTER_SECONDS=60, OUTBOX_STATUS_LIMIT=1000)
    @patch("core.status.check_worker", return_value={"status": "ok", "worker_count": 1, "latency_ms": 1})
    @patch("core.status.check_redis", return_value={"status": "ok", "latency_ms": 1})
    def test_status_includes_outbox_counts_and_degrades_on_stale_or_failed_backlog(self, _redis, _worker):
        fresh = self.make_event(event_type="meeting.fresh")
        stale = self.make_event(event_type="meeting.stale", payload={"meeting_id": str(self.meeting.id), "kind": "stale"})
        failed = self.make_event(event_type="meeting.failed", status=OutboxEvent.Status.FAILED, last_error="send failed")
        old_time = timezone.now() - timedelta(seconds=90)
        OutboxEvent.objects.filter(id=stale.id).update(created_at=old_time)

        payload = build_status()

        self.assertEqual(payload["status"], "degraded")
        self.assertEqual(payload["outbox"]["status"], "degraded")
        self.assertEqual(payload["outbox"]["unpublished_count"], 3)
        self.assertEqual(payload["outbox"]["pending_count"], 2)
        self.assertEqual(payload["outbox"]["failed_count"], 1)
        self.assertEqual(payload["outbox"]["last_error_count"], 1)
        self.assertGreaterEqual(payload["outbox"]["oldest_eligible_age_seconds"], 60)
        self.assertIn(str(fresh.id), str(OutboxEvent.objects.values_list("id", flat=True)))
        self.assertIn(str(failed.id), str(OutboxEvent.objects.values_list("id", flat=True)))

    @override_settings(OUTBOX_BACKLOG_DEGRADED_AFTER_SECONDS=60, OUTBOX_STATUS_LIMIT=1000)
    @patch("core.status.check_worker", return_value={"status": "ok", "worker_count": 1, "latency_ms": 1})
    @patch("core.status.check_redis", return_value={"status": "ok", "latency_ms": 1})
    def test_status_does_not_treat_fresh_in_progress_as_eligible(self, _redis, _worker):
        self.make_event(status=OutboxEvent.Status.IN_PROGRESS, locked_at=timezone.now(), locked_by="worker")
        self.make_event(status=OutboxEvent.Status.IN_PROGRESS, locked_at=timezone.now() - timedelta(seconds=61), locked_by="worker-old")

        payload = build_status()

        self.assertEqual(payload["outbox"]["in_progress_count"], 2)
        self.assertEqual(payload["outbox"]["eligible_count"], 0)
        self.assertGreaterEqual(payload["outbox"]["oldest_unpublished_age_seconds"], 0)
        self.assertEqual(payload["outbox"]["oldest_eligible_age_seconds"], 0)
