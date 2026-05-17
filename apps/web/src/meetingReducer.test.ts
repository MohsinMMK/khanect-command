import { describe, expect, it } from 'vitest';
import type { Meeting, MeetingCommand, MeetingSnapshot, MeetingSummary, OutboxEvent, TranscriptSegment } from './api';
import { initialMeetingState, meetingReducer } from './meetingReducer';

const now = '2026-05-16T00:00:00.000Z';

function meeting(overrides: Partial<Meeting> = {}): Meeting {
  return {
    id: 'meeting-1',
    workspace: 'workspace-1',
    title: 'Stabilization Sync',
    status: 'active',
    started_at: now,
    ended_at: null,
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

function segment(overrides: Partial<TranscriptSegment> = {}): TranscriptSegment {
  return {
    id: 'segment-1',
    workspace: 'workspace-1',
    meeting: 'meeting-1',
    speaker: 'Ada',
    text: 'Ship safer beta.',
    source: 'manual',
    start_ms: 0,
    end_ms: 1000,
    confidence: null,
    revision: 1,
    created_at: now,
    ...overrides,
  };
}

function command(overrides: Partial<MeetingCommand> = {}): MeetingCommand {
  return {
    id: 'command-1',
    workspace: 'workspace-1',
    meeting: 'meeting-1',
    job: null,
    transcript_segment: null,
    source: 'user',
    command_text: 'summarize this meeting',
    command_type: 'summary_refresh',
    status: 'queued',
    result: {},
    result_text: '',
    error_message: '',
    metadata: {},
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

function summary(overrides: Partial<MeetingSummary> = {}): MeetingSummary {
  return {
    id: 'summary-1',
    workspace: 'workspace-1',
    meeting: 'meeting-1',
    job: null,
    status: 'ready',
    source: 'manual',
    revision: 1,
    summary_text: 'Initial summary',
    key_points: [],
    open_questions: [],
    context_refs: [],
    transcript_segment_count: 1,
    from_segment: null,
    to_segment: null,
    model_name: 'test-model',
    error_message: '',
    metadata: {},
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

function event(overrides: Partial<OutboxEvent> = {}): OutboxEvent {
  return {
    id: 'event-1',
    workspace: 'workspace-1',
    aggregate_type: 'meeting',
    aggregate_id: 'meeting-1',
    event_type: 'noop',
    payload: {},
    published_at: null,
    created_at: now,
    ...overrides,
  };
}

function snapshot(overrides: Partial<MeetingSnapshot> = {}): MeetingSnapshot {
  return {
    meeting: meeting(),
    segments: [],
    artifacts: [],
    jobs: [],
    decisions: [],
    action_items: [],
    summary: null,
    commands: [],
    context_uploads: [],
    research_tasks: [],
    research_results: [],
    events: [],
    ...overrides,
  };
}

describe('meetingReducer', () => {
  it('loads snapshots with sorted and deduped segments/events', () => {
    const state = meetingReducer(initialMeetingState, {
      type: 'snapshotLoaded',
      snapshot: snapshot({
        segments: [segment({ id: 'later', start_ms: 2000 }), segment({ id: 'earlier', start_ms: 100 }), segment({ id: 'later', text: 'updated', start_ms: 2000 })],
        events: [event({ id: 'event-b', created_at: '2026-05-16T00:00:02.000Z' }), event({ id: 'event-a', created_at: '2026-05-16T00:00:01.000Z' }), event({ id: 'event-b', payload: { deduped: true }, created_at: '2026-05-16T00:00:02.000Z' })],
      }),
    });

    expect(state.segments.map((item) => item.id)).toEqual(['earlier', 'later']);
    expect(state.segments[1].text).toBe('updated');
    expect(state.events.map((item) => item.id)).toEqual(['event-a', 'event-b']);
    expect(state.events[1].payload).toEqual({ deduped: true });
  });

  it('merges queued and completed command events by id', () => {
    const queued = command({ status: 'queued', result_text: '' });
    const completed = command({ status: 'completed', result_text: 'Summary queued.' });
    const withQueued = meetingReducer(initialMeetingState, {
      type: 'eventReceived',
      event: event({ id: 'command-event-1', event_type: 'meeting.command.queued', payload: { command: queued } }),
    });
    const withCompleted = meetingReducer(withQueued, {
      type: 'eventReceived',
      event: event({ id: 'command-event-2', event_type: 'meeting.command.completed', payload: { command: completed }, created_at: '2026-05-16T00:00:03.000Z' }),
    });

    expect(withCompleted.commands).toHaveLength(1);
    expect(withCompleted.commands[0].status).toBe('completed');
    expect(withCompleted.commands[0].result_text).toBe('Summary queued.');
  });

  it('keeps newest summary revision from summary events', () => {
    const base = meetingReducer(initialMeetingState, {
      type: 'eventReceived',
      event: event({ id: 'summary-event-1', event_type: 'meeting.summary.updated', payload: { summary: summary({ revision: 1, summary_text: 'Old' }) } }),
    });
    const newer = meetingReducer(base, {
      type: 'eventReceived',
      event: event({ id: 'summary-event-2', event_type: 'meeting.summary.updated', payload: { summary: summary({ revision: 2, summary_text: 'New' }) } }),
    });
    const stale = meetingReducer(newer, {
      type: 'eventReceived',
      event: event({ id: 'summary-event-3', event_type: 'meeting.summary.updated', payload: { summary: summary({ revision: 1, summary_text: 'Stale' }) } }),
    });

    expect(stale.summary?.revision).toBe(2);
    expect(stale.summary?.summary_text).toBe('New');
  });

  it('dedupes duplicate event ids', () => {
    const first = meetingReducer(initialMeetingState, {
      type: 'eventReceived',
      event: event({ id: 'duplicate-event', event_type: 'transcript.segment.created', payload: { segment: segment({ id: 's1', text: 'first' }) } }),
    });
    const second = meetingReducer(first, {
      type: 'eventReceived',
      event: event({ id: 'duplicate-event', event_type: 'transcript.segment.created', payload: { segment: segment({ id: 's1', text: 'second' }) } }),
    });

    expect(second.events).toHaveLength(1);
    expect(second.segments).toHaveLength(1);
    expect(second.segments[0].text).toBe('second');
  });
});
