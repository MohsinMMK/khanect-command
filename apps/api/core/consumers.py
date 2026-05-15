"""WebSocket consumers."""
from __future__ import annotations

import json

from channels.generic.websocket import AsyncWebsocketConsumer


class MeetingConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.meeting_id = self.scope["url_route"]["kwargs"]["meeting_id"]
        self.group_name = f"meeting_{self.meeting_id}"
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()
        await self.send_json({"type": "connected", "meeting_id": str(self.meeting_id)})

    async def disconnect(self, _close_code):
        await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def receive(self, text_data=None, bytes_data=None):
        if text_data:
            data = json.loads(text_data)
            if data.get("type") == "ping":
                await self.send_json({"type": "pong"})

    async def meeting_event(self, event):
        await self.send_json(event["payload"])

    async def send_json(self, data: dict):
        await self.send(text_data=json.dumps(data, default=str))
