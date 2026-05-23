"""WebSocket consumers."""
from __future__ import annotations

import json
from urllib.parse import parse_qs

from channels.db import database_sync_to_async
from django.db.models import Q
from channels.generic.websocket import AsyncWebsocketConsumer

from .models import Meeting


@database_sync_to_async
def user_can_access_meeting(user, meeting_id) -> bool:
    if not user or not user.is_authenticated:
        return False
    return Meeting.objects.filter(id=meeting_id).filter(Q(workspace__owner=user) | Q(workspace__memberships__user=user)).exists()


class MeetingConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.meeting_id = self.scope["url_route"]["kwargs"]["meeting_id"]
        if not await user_can_access_meeting(self.scope.get("user"), self.meeting_id):
            await self.close(code=4403)
            return
        self.group_name = f"meeting_{self.meeting_id}"
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()
        query = parse_qs(self.scope.get("query_string", b"").decode())
        last_event_id = (query.get("last_event_id") or [None])[0]
        await self.send_json({
            "type": "connected",
            "meeting_id": str(self.meeting_id),
            "resync_required": True,
            "snapshot_url": f"/api/meetings/{self.meeting_id}/snapshot/",
            "last_event_id": last_event_id,
        })

    async def disconnect(self, _close_code):
        if hasattr(self, "group_name"):
            await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def receive(self, text_data=None, bytes_data=None):
        if text_data:
            data = json.loads(text_data)
            if data.get("type") == "ping":
                await self.send_json({"type": "pong"})
                return
            if data.get("type") == "cursor_move":
                await self.channel_layer.group_send(
                    self.group_name,
                    {
                        "type": "peer_cursor_move",
                        "sender_channel_name": self.channel_name,
                        "payload": data,
                    }
                )

    async def peer_cursor_move(self, event):
        if self.channel_name != event["sender_channel_name"]:
            await self.send_json(event["payload"])

    async def meeting_event(self, event):
        await self.send_json(event["payload"])

    async def send_json(self, data: dict):
        await self.send(text_data=json.dumps(data, default=str))
