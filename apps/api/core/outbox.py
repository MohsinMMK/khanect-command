"""Durable outbox dispatch helpers."""
from __future__ import annotations

from typing import Any

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db import transaction
from django.utils import timezone

from .models import OutboxEvent

ERROR_MAX_LENGTH = 4000


def meeting_id_for_event(event: OutboxEvent) -> str | None:
    if event.aggregate_type == "meeting":
        return event.aggregate_id
    meeting_id = event.payload.get("meeting_id")
    return str(meeting_id) if meeting_id else None


def serialize_event(event: OutboxEvent) -> dict[str, Any]:
    return {
        "type": "event",
        "id": str(event.id),
        "workspace": str(event.workspace_id) if event.workspace_id else None,
        "aggregate_type": event.aggregate_type,
        "aggregate_id": event.aggregate_id,
        "event_type": event.event_type,
        "payload": event.payload,
        "published_at": event.published_at.isoformat() if event.published_at else None,
        "created_at": event.created_at.isoformat() if event.created_at else None,
    }


def dispatch_event(event: OutboxEvent) -> bool:
    """Send one outbox event to its Channels group and mark publish state."""

    if event.published_at:
        return False
    meeting_id = meeting_id_for_event(event)
    if not meeting_id:
        return False
    try:
        layer = get_channel_layer()
        if layer is None:
            raise RuntimeError("channel layer unavailable")
        payload = serialize_event(event)
        async_to_sync(layer.group_send)(
            f"meeting_{meeting_id}",
            {"type": "meeting.event", "payload": payload},
        )
        event.attempts += 1
        event.published_at = timezone.now()
        event.last_error = ""
        event.save(update_fields=["attempts", "published_at", "last_error", "updated_at"])
        return True
    except Exception as exc:
        event.attempts += 1
        event.last_error = str(exc)[:ERROR_MAX_LENGTH]
        event.save(update_fields=["attempts", "last_error", "updated_at"])
        return False


def dispatch_pending_events(limit: int = 100) -> dict[str, int]:
    """Dispatch unpublished events in created order. Safe to run repeatedly."""

    limit = max(1, int(limit or 100))
    summary = {"attempted": 0, "sent": 0, "failed": 0}
    with transaction.atomic():
        events = list(
            OutboxEvent.objects.select_for_update(skip_locked=True)
            .filter(published_at__isnull=True)
            .order_by("created_at")[:limit]
        )
        for event in events:
            summary["attempted"] += 1
            if dispatch_event(event):
                summary["sent"] += 1
            else:
                event.refresh_from_db(fields=["published_at", "last_error"])
                if event.published_at:
                    summary["sent"] += 1
                elif event.last_error:
                    summary["failed"] += 1
    return summary
