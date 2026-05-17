import { initialMeetingState, meetingReducer, type MeetingState } from './meetingReducer';
import type { ActionItem, MeetingCommand, MeetingDecision, MeetingSnapshot, MeetingSummary, OutboxEvent } from './api';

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
    decisions: [],
    action_items: [],
    summary: null,
    commands: [],
    context_uploads: [],
    research_tasks: [],
    research_results: [],
    events: [],
  };
}

function decision(id: string, meetingId: string, segmentId: string): MeetingDecision {
  return {
    id,
    workspace: 'workspace-1',
    meeting: meetingId,
    transcript_segment: segmentId,
    title: 'Ship it',
    description: '',
    status: 'accepted',
    source: 'manual',
    decided_by: '',
    decided_at: null,
    confidence: null,
    metadata: {},
    created_at: '2026-05-16T00:00:03Z',
    updated_at: '2026-05-16T00:00:03Z',
  };
}

function actionItem(id: string, meetingId: string, segmentId: string): ActionItem {
  return {
    id,
    workspace: 'workspace-1',
    meeting: meetingId,
    transcript_segment: segmentId,
    title: 'Follow up',
    description: '',
    status: 'open',
    source: 'manual',
    owner_label: 'Alex',
    due_at: null,
    completed_at: null,
    confidence: null,
    metadata: {},
    created_at: '2026-05-16T00:00:04Z',
    updated_at: '2026-05-16T00:00:04Z',
  };
}

function command(id: string, meetingId: string, status: MeetingCommand['status'] = 'queued'): MeetingCommand {
  return {
    id,
    workspace: 'workspace-1',
    meeting: meetingId,
    job: 'job-command',
    transcript_segment: null,
    source: 'typed',
    command_text: 'summarize',
    command_type: 'summary_refresh',
    status,
    result: {},
    result_text: '',
    error_message: '',
    metadata: {},
    created_at: '2026-05-16T00:00:11Z',
    updated_at: '2026-05-16T00:00:11Z',
  };
}

function summary(id: string, meetingId: string, revision = 1, status: MeetingSummary['status'] = 'ready', updatedAt = '2026-05-16T00:00:07Z'): MeetingSummary {
  return {
    id,
    workspace: 'workspace-1',
    meeting: meetingId,
    job: 'job-1',
    status,
    source: 'auto',
    revision,
    summary_text: 'Meeting summary',
    key_points: ['Point'],
    open_questions: [],
    context_refs: [],
    transcript_segment_count: 1,
    from_segment: null,
    to_segment: null,
    model_name: 'qwen3:1.7b',
    error_message: '',
    metadata: {},
    created_at: '2026-05-16T00:00:07Z',
    updated_at: updatedAt,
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

state = meetingReducer(state, {
  type: 'snapshotLoaded',
  snapshot: {
    ...snapshot('meeting-a', 'segment-a'),
    decisions: [decision('decision-a', 'meeting-a', 'segment-a')],
    action_items: [actionItem('action-a', 'meeting-a', 'segment-a')],
    summary: summary('summary-a', 'meeting-a'),
    commands: [command('command-a', 'meeting-a')],
  },
});
assert(state.decisions.length === 1 && state.decisions[0].id === 'decision-a', 'loads snapshot decisions');
assert(state.actionItems.length === 1 && state.actionItems[0].id === 'action-a', 'loads snapshot action items');
assert(state.summary?.id === 'summary-a', 'loads snapshot summary');
assert(state.commands.length === 1 && state.commands[0].id === 'command-a', 'loads snapshot commands');

state = meetingReducer(state, {
  type: 'eventReceived',
  event: {
    id: 'event-decision-b',
    workspace: 'workspace-1',
    aggregate_type: 'decision',
    aggregate_id: 'decision-b',
    event_type: 'decision.created',
    payload: { meeting_id: 'meeting-a', decision: decision('decision-b', 'meeting-a', 'segment-a') },
    published_at: null,
    created_at: '2026-05-16T00:00:05Z',
  },
});
state = meetingReducer(state, {
  type: 'eventReceived',
  event: {
    id: 'event-action-b',
    workspace: 'workspace-1',
    aggregate_type: 'action_item',
    aggregate_id: 'action-b',
    event_type: 'action_item.created',
    payload: { meeting_id: 'meeting-a', action_item: actionItem('action-b', 'meeting-a', 'segment-a') },
    published_at: null,
    created_at: '2026-05-16T00:00:06Z',
  },
});
assert(state.decisions.some((item) => item.id === 'decision-b'), 'loads live decision event');
assert(state.actionItems.some((item) => item.id === 'action-b'), 'loads live action item event');
state = meetingReducer(state, {
  type: 'eventReceived',
  event: {
    id: 'event-summary-b',
    workspace: 'workspace-1',
    aggregate_type: 'meeting_summary',
    aggregate_id: 'summary-b',
    event_type: 'meeting.summary.updated',
    payload: { meeting_id: 'meeting-a', summary: summary('summary-b', 'meeting-a') },
    published_at: null,
    created_at: '2026-05-16T00:00:08Z',
  },
});
assert(state.summary?.id === 'summary-b', 'loads live summary event');
state = meetingReducer(state, {
  type: 'eventReceived',
  event: {
    id: 'event-summary-old',
    workspace: 'workspace-1',
    aggregate_type: 'meeting_summary',
    aggregate_id: 'summary-old',
    event_type: 'meeting.summary.queued',
    payload: { meeting_id: 'meeting-a', summary: summary('summary-old', 'meeting-a', 1, 'queued', '2026-05-16T00:00:01Z') },
    published_at: null,
    created_at: '2026-05-16T00:00:09Z',
  },
});
assert(state.summary?.id === 'summary-b', 'ignores stale summary event');
state = meetingReducer(state, {
  type: 'eventReceived',
  event: {
    id: 'event-summary-failed',
    workspace: 'workspace-1',
    aggregate_type: 'meeting_summary',
    aggregate_id: 'summary-failed',
    event_type: 'meeting.summary.failed',
    payload: { meeting_id: 'meeting-a', summary: summary('summary-failed', 'meeting-a', 2, 'failed', '2026-05-16T00:00:10Z') },
    published_at: null,
    created_at: '2026-05-16T00:00:10Z',
  },
});
assert(state.summary?.id === 'summary-failed' && state.summary.status === 'failed', 'loads newer failed summary event');
state = meetingReducer(state, {
  type: 'eventReceived',
  event: {
    id: 'event-command-b',
    workspace: 'workspace-1',
    aggregate_type: 'meeting_command',
    aggregate_id: 'command-b',
    event_type: 'meeting.command.completed',
    payload: { meeting_id: 'meeting-a', command: command('command-b', 'meeting-a', 'completed') },
    published_at: null,
    created_at: '2026-05-16T00:00:12Z',
  },
});
assert(state.commands.some((item) => item.id === 'command-b' && item.status === 'completed'), 'loads live command event');
state = meetingReducer(state, { type: 'commandRequested', command: command('command-c', 'meeting-a', 'queued') });
state = meetingReducer(state, {
  type: 'eventReceived',
  event: {
    id: 'event-command-c-running',
    workspace: 'workspace-1',
    aggregate_type: 'meeting_command',
    aggregate_id: 'command-c',
    event_type: 'meeting.command.running',
    payload: { meeting_id: 'meeting-a', command: command('command-c', 'meeting-a', 'running') },
    published_at: null,
    created_at: '2026-05-16T00:00:12Z',
  },
});
assert(state.commands.find((item) => item.id === 'command-c')?.status === 'running', 'updates command from live running event');
state = meetingReducer(state, { type: 'commandsLoaded', commands: [command('command-c', 'meeting-a', 'running')] });
assert(state.commands.filter((item) => item.id === 'command-c').length === 1, 'dedupes command requested plus list refresh');
assert(state.commands.find((item) => item.id === 'command-c')?.status === 'running', 'updates command from list refresh');
state = meetingReducer(state, {
  type: 'eventReceived',
  event: {
    id: 'event-command-c-failed',
    workspace: 'workspace-1',
    aggregate_type: 'meeting_command',
    aggregate_id: 'command-c',
    event_type: 'meeting.command.failed',
    payload: { meeting_id: 'meeting-a', command: { ...command('command-c', 'meeting-a', 'failed'), error_message: 'child queue failed' } },
    published_at: null,
    created_at: '2026-05-16T00:00:13Z',
  },
});
assert(state.commands.find((item) => item.id === 'command-c')?.error_message === 'child queue failed', 'updates failed command from live event');
state = meetingReducer(state, {
  type: 'eventReceived',
  event: {
    id: 'event-command-d-unsupported',
    workspace: 'workspace-1',
    aggregate_type: 'meeting_command',
    aggregate_id: 'command-d',
    event_type: 'meeting.command.unsupported',
    payload: { meeting_id: 'meeting-a', command: { ...command('command-d', 'meeting-a', 'unsupported'), command_type: 'unsupported', result_text: 'No supported command intent detected.' } },
    published_at: null,
    created_at: '2026-05-16T00:00:14Z',
  },
});
assert(state.commands.some((item) => item.id === 'command-d' && item.status === 'unsupported'), 'loads unsupported command event');

state = meetingReducer(state, { type: 'eventReceived', event: event('event-1', 'meeting-a', 'segment-live') });
state = meetingReducer(state, { type: 'snapshotLoaded', snapshot: { ...snapshot('meeting-a', 'segment-live'), commands: [command('command-c', 'meeting-a', 'failed')], events: [event('event-1', 'meeting-a', 'segment-live')] } });
assert(state.segments.filter((segment) => segment.id === 'segment-live').length === 1, 'dedupes live event plus reconnect snapshot segment');
assert(state.commands.filter((item) => item.id === 'command-c').length === 1, 'dedupes live event plus reconnect snapshot command');
assert(state.events.filter((item) => item.id === 'event-1').length === 1, 'dedupes live event plus reconnect snapshot event');

state = meetingReducer(state, { type: 'snapshotLoaded', snapshot: snapshot('meeting-b', 'segment-b') });
assert(state.meeting?.id === 'meeting-b', 'switches to meeting B');
assert(state.segments.length === 1 && state.segments[0].id === 'segment-b', 'snapshot replace clears old meeting segments');
assert(state.events.length === 0, 'snapshot replace clears old meeting events');

console.log('phase12 reducer smoke OK');
