import type { ConnectionStatus } from './meetingReducer';
import type { OutboxEvent } from './api';

type MeetingSocketOptions = {
  meetingId: string;
  onEvent: (event: OutboxEvent) => void;
  onResync: () => void | Promise<void>;
  onStatus: (status: ConnectionStatus) => void;
};

export function connectMeetingSocket({ meetingId, onEvent, onResync, onStatus }: MeetingSocketOptions): () => void {
  let socket: WebSocket | null = null;
  let stopped = false;
  let attempts = 0;
  let openedOnce = false;

  const buildUrl = () => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws/meetings/${meetingId}/`;
  };

  const connect = () => {
    if (stopped) return;
    onStatus(openedOnce ? 'reconnecting' : 'connecting');
    socket = new WebSocket(buildUrl());

    socket.onopen = () => {
      attempts = 0;
      openedOnce = true;
      onStatus('connected');
      void onResync();
    };

    socket.onmessage = (message) => {
      const data = JSON.parse(message.data);
      if (data.type === 'connected' || data.type === 'pong') return;
      if (data.type === 'event' && data.id) onEvent(data);
    };

    socket.onclose = () => {
      if (stopped) return;
      onStatus('offline');
      attempts += 1;
      const delay = Math.min(5000, 500 * attempts);
      window.setTimeout(connect, delay);
    };

    socket.onerror = () => {
      socket?.close();
    };
  };

  connect();

  const cleanup = () => {
    stopped = true;
    socket?.close();
  };

  cleanup.send = (data: unknown) => {
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(data));
    }
  };

  return cleanup;
}
