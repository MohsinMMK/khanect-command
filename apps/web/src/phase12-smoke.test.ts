import { initialMeetingState, meetingReducer, type MeetingState } from './meetingReducer';
import type { MeetingSnapshot, OutboxEvent } from './api';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function snapshot(id: string, segmentId: string): MeetingSnapshot {
  return {
    meeting: {
      id,
      workspace: 'workspace-1',
      title: `Meeting ${id}`,
      status: 'active',
      started_at: '2026-05-16T00:00:00Z',
      ended_at: null,
      created_at: '2026-05-16T00:00:00Z',
      updated_at: '2026-05-16T00:00:00Z',
    },
    segments: [
      {
        id: segmentId,
        workspace: 'workspace-1',
        meeting: id,
        speaker: 'A',
        text: `Segment ${segmentId}`,
        source: 'manual',
        start_ms: 0,
        end_ms: 0,
        confidence: null,
        revision: 1,
        created_at: '2026-05-16T00:00:01Z',
      },
    ],
    artifacts: [],
    jobs: [],
    events: [],
  };
}

function event(id: string, meetingId: string, segmentId: string): OutboxEvent {
  return {
    id,
    workspace: 'workspace-1',
    aggregate_type: 'meeting',
    aggregate_id: meetingId,
    event_type: 'transcript.segment.created',
    payload: {
      meeting_id: meetingId,
      segment: snapshot(meetingId, segmentId).segments[0],
    },
    published_at: null,
    created_at: '2026-05-16T00:00:02Z',
  };
}

let state: MeetingState = meetingReducer(initialMeetingState, { type: 'snapshotLoaded', snapshot: snapshot('meeting-a', 'segment-a') });
assert(state.meeting?.id === 'meeting-a', 'loads meeting A');
assert(state.segments.length === 1 && state.segments[0].id === 'segment-a', 'loads meeting A segment');

state = meetingReducer(state, { type: 'eventReceived', event: event('event-1', 'meeting-a', 'segment-live') });
state = meetingReducer(state, { type: 'snapshotLoaded', snapshot: { ...snapshot('meeting-a', 'segment-live'), events: [event('event-1', 'meeting-a', 'segment-live')] } });
assert(state.segments.filter((segment) => segment.id === 'segment-live').length === 1, 'dedupes live event plus reconnect snapshot segment');
assert(state.events.filter((item) => item.id === 'event-1').length === 1, 'dedupes live event plus reconnect snapshot event');

state = meetingReducer(state, { type: 'snapshotLoaded', snapshot: snapshot('meeting-b', 'segment-b') });
assert(state.meeting?.id === 'meeting-b', 'switches to meeting B');
assert(state.segments.length === 1 && state.segments[0].id === 'segment-b', 'snapshot replace clears old meeting segments');
assert(state.events.length === 0, 'snapshot replace clears old meeting events');

console.log('phase12 reducer smoke OK');
