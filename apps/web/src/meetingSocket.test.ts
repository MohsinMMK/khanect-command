import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OutboxEvent } from './api';
import { connectMeetingSocket } from './meetingSocket';

class MockWebSocket {
  static instances: MockWebSocket[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((message: MessageEvent<string>) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  url: string;
  closed = false;

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }

  close() {
    this.closed = true;
  }

  open() {
    this.onopen?.();
  }

  message(data: unknown) {
    this.onmessage?.({ data: JSON.stringify(data) } as MessageEvent<string>);
  }

  closeFromServer() {
    this.onclose?.();
  }
}

const originalWebSocket = globalThis.WebSocket;

beforeEach(() => {
  vi.useFakeTimers();
  MockWebSocket.instances = [];
  Object.defineProperty(window, 'location', {
    value: { protocol: 'http:', host: 'localhost:5173' },
    writable: true,
  });
  globalThis.WebSocket = MockWebSocket as unknown as typeof WebSocket;
});

afterEach(() => {
  globalThis.WebSocket = originalWebSocket;
  vi.useRealTimers();
});

describe('connectMeetingSocket', () => {
  it('connects, reports status, and resyncs on open', () => {
    const onStatus = vi.fn();
    const onResync = vi.fn();
    const cleanup = connectMeetingSocket({ meetingId: 'meeting-1', onEvent: vi.fn(), onResync, onStatus });

    expect(onStatus).toHaveBeenCalledWith('connecting');
    expect(MockWebSocket.instances[0].url).toBe('ws://localhost:5173/ws/meetings/meeting-1/');

    MockWebSocket.instances[0].open();

    expect(onStatus).toHaveBeenCalledWith('connected');
    expect(onResync).toHaveBeenCalledTimes(1);
    cleanup();
  });

  it('forwards event messages and ignores housekeeping messages', () => {
    const onEvent = vi.fn();
    const cleanup = connectMeetingSocket({ meetingId: 'meeting-1', onEvent, onResync: vi.fn(), onStatus: vi.fn() });
    const socket = MockWebSocket.instances[0];
    const event: Partial<OutboxEvent> = { type: 'event', id: 'event-1', event_type: 'transcript.segment.created' };

    socket.message({ type: 'connected' });
    socket.message({ type: 'pong' });
    socket.message(event);

    expect(onEvent).toHaveBeenCalledTimes(1);
    expect(onEvent).toHaveBeenCalledWith(expect.objectContaining({ id: 'event-1' }));
    cleanup();
  });

  it('schedules reconnect after close and marks reconnecting after first open', () => {
    const onStatus = vi.fn();
    const cleanup = connectMeetingSocket({ meetingId: 'meeting-1', onEvent: vi.fn(), onResync: vi.fn(), onStatus });
    const first = MockWebSocket.instances[0];

    first.open();
    first.closeFromServer();
    expect(onStatus).toHaveBeenCalledWith('offline');

    vi.advanceTimersByTime(500);

    expect(MockWebSocket.instances).toHaveLength(2);
    expect(onStatus).toHaveBeenLastCalledWith('reconnecting');
    cleanup();
  });

  it('cleanup closes socket and prevents reconnect', () => {
    const cleanup = connectMeetingSocket({ meetingId: 'meeting-1', onEvent: vi.fn(), onResync: vi.fn(), onStatus: vi.fn() });
    const first = MockWebSocket.instances[0];

    cleanup();
    first.closeFromServer();
    vi.advanceTimersByTime(5000);

    expect(first.closed).toBe(true);
    expect(MockWebSocket.instances).toHaveLength(1);
  });
});
