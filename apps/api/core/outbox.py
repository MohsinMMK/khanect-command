"""Durable outbox dispatch helpers."""
from __future__ import annotations

import socket
import uuid
from datetime import timedelta
from typing import Any

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from .models import OutboxEvent

ERROR_MAX_LENGTH = 4000
DEFAULT_LOCK_TIMEOUT_SECONDS = 120
RETRY_DELAYS_SECONDS = [5, 30, 120, 300]


def meeting_id_for_event(event: OutboxEvent) -> str | None:
    if event.meeting_id:
        return str(event.meeting_id)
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


def _lock_token() -> str:
    return f"{socket.gethostname()}:{uuid.uuid4()}"


def _retry_delay(attempts: int) -> timedelta:
    index = min(max(attempts - 1, 0), len(RETRY_DELAYS_SECONDS) - 1)
    return timedelta(seconds=RETRY_DELAYS_SECONDS[index])


def _eligible_filter(now):
    stale_before = now - timedelta(seconds=DEFAULT_LOCK_TIMEOUT_SECONDS)
    return (
        Q(status__in=[OutboxEvent.Status.PENDING, OutboxEvent.Status.FAILED], published_at__isnull=True, dead_lettered_at__isnull=True)
        & (Q(next_attempt_at__isnull=True) | Q(next_attempt_at__lte=now))
    ) | Q(status=OutboxEvent.Status.IN_PROGRESS, published_at__isnull=True, locked_at__lt=stale_before)


def claim_event(event_id, *, lock_token: str | None = None, now=None) -> tuple[OutboxEvent | None, str | None]:
    """Atomically claim one eligible event for send outside transaction."""

    now = now or timezone.now()
    lock_token = lock_token or _lock_token()
    with transaction.atomic():
        event = OutboxEvent.objects.select_for_update(skip_locked=True).filter(id=event_id).first()
        if event is None or not _event_is_eligible(event, now):
            return None, None
        event.status = OutboxEvent.Status.IN_PROGRESS
        event.locked_at = now
        event.locked_by = lock_token
        event.last_attempt_at = now
        event.save(update_fields=["status", "locked_at", "locked_by", "last_attempt_at", "updated_at"])
        return event, lock_token


def _event_is_eligible(event: OutboxEvent, now) -> bool:
    if event.published_at or event.dead_lettered_at or event.status == OutboxEvent.Status.DEAD_LETTER:
        return False
    if event.status == OutboxEvent.Status.IN_PROGRESS:
        return bool(event.locked_at and event.locked_at < now - timedelta(seconds=DEFAULT_LOCK_TIMEOUT_SECONDS))
    return event.status in {OutboxEvent.Status.PENDING, OutboxEvent.Status.FAILED} and (event.next_attempt_at is None or event.next_attempt_at <= now)


def _mark_success(event: OutboxEvent, lock_token: str) -> bool:
    now = timezone.now()
    updated = OutboxEvent.objects.filter(id=event.id, status=OutboxEvent.Status.IN_PROGRESS, locked_by=lock_token).update(
        attempts=event.attempts + 1,
        status=OutboxEvent.Status.PUBLISHED,
        published_at=now,
        next_attempt_at=None,
        locked_at=None,
        locked_by="",
        last_error="",
        updated_at=now,
    )
    return bool(updated)


def _mark_failure(event: OutboxEvent, lock_token: str, exc: Exception) -> bool:
    now = timezone.now()
    attempts = event.attempts + 1
    terminal = attempts >= event.max_attempts
    updated = OutboxEvent.objects.filter(id=event.id, status=OutboxEvent.Status.IN_PROGRESS, locked_by=lock_token).update(
        attempts=attempts,
        status=OutboxEvent.Status.DEAD_LETTER if terminal else OutboxEvent.Status.FAILED,
        next_attempt_at=None if terminal else now + _retry_delay(attempts),
        locked_at=None,
        locked_by="",
        dead_lettered_at=now if terminal else None,
        last_error=str(exc)[:ERROR_MAX_LENGTH],
        updated_at=now,
    )
    return bool(updated)


def dispatch_event(event: OutboxEvent) -> bool:
    """Send one outbox event to its Channels group and mark durable publish state."""

    claimed, lock_token = claim_event(event.id)
    if claimed is None or lock_token is None:
        return False
    meeting_id = meeting_id_for_event(claimed)
    if not meeting_id:
        _mark_failure(claimed, lock_token, RuntimeError("meeting id unavailable"))
        return False
    try:
        layer = get_channel_layer()
        if layer is None:
            raise RuntimeError("channel layer unavailable")
        payload = serialize_event(claimed)
        async_to_sync(layer.group_send)(
            f"meeting_{meeting_id}",
            {"type": "meeting.event", "payload": payload},
        )
        return _mark_success(claimed, lock_token)
    except Exception as exc:
        _mark_failure(claimed, lock_token, exc)
        return False


def dispatch_pending_events(limit: int = 100) -> dict[str, int]:
    """Claim eligible unpublished events in created order. Safe to run repeatedly."""

    limit = max(1, int(limit or 100))
    summary = {"attempted": 0, "sent": 0, "failed": 0, "dead_lettered": 0}
    now = timezone.now()
    with transaction.atomic():
        events = list(
            OutboxEvent.objects.select_for_update(skip_locked=True)
            .filter(_eligible_filter(now))
            .order_by("created_at", "id")[:limit]
        )
        claims: list[tuple[OutboxEvent, str]] = []
        for event in events:
            token = _lock_token()
            event.status = OutboxEvent.Status.IN_PROGRESS
            event.locked_at = now
            event.locked_by = token
            event.last_attempt_at = now
            event.save(update_fields=["status", "locked_at", "locked_by", "last_attempt_at", "updated_at"])
            claims.append((event, token))
    for event, token in claims:
        summary["attempted"] += 1
        meeting_id = meeting_id_for_event(event)
        if not meeting_id:
            _mark_failure(event, token, RuntimeError("meeting id unavailable"))
        else:
            try:
                layer = get_channel_layer()
                if layer is None:
                    raise RuntimeError("channel layer unavailable")
                payload = serialize_event(event)
                async_to_sync(layer.group_send)(f"meeting_{meeting_id}", {"type": "meeting.event", "payload": payload})
                if _mark_success(event, token):
                    summary["sent"] += 1
                    continue
            except Exception as exc:
                _mark_failure(event, token, exc)
        event.refresh_from_db(fields=["status"])
        if event.status == OutboxEvent.Status.DEAD_LETTER:
            summary["dead_lettered"] += 1
        else:
            summary["failed"] += 1
    return summary
