import type { GeneratedArtifact, JobRun, Meeting, MeetingSnapshot, OutboxEvent, TranscriptSegment } from './api';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'offline';

export type MeetingState = {
  meeting: Meeting | null;
  segments: TranscriptSegment[];
  artifacts: GeneratedArtifact[];
  jobs: JobRun[];
  events: OutboxEvent[];
  connectionStatus: ConnectionStatus;
  lastSnapshotAt: string | null;
};

export type MeetingAction =
  | { type: 'snapshotLoaded'; snapshot: MeetingSnapshot }
  | { type: 'eventReceived'; event: OutboxEvent }
  | { type: 'segmentCreated'; segment: TranscriptSegment }
  | { type: 'artifactRequested'; artifact: GeneratedArtifact }
  | { type: 'jobsLoaded'; jobs: JobRun[] }
  | { type: 'meetingEnded'; meeting: Meeting }
  | { type: 'connectionChanged'; status: ConnectionStatus };

export const initialMeetingState: MeetingState = {
  meeting: null,
  segments: [],
  artifacts: [],
  jobs: [],
  events: [],
  connectionStatus: 'idle',
  lastSnapshotAt: null,
};

function byId<T extends { id: string }>(items: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of items) map.set(item.id, { ...map.get(item.id), ...item });
  return [...map.values()];
}

function sortSegments(items: TranscriptSegment[]): TranscriptSegment[] {
  return byId(items).sort((a, b) => a.start_ms - b.start_ms || a.created_at.localeCompare(b.created_at));
}

function sortEvents(items: OutboxEvent[]): OutboxEvent[] {
  return byId(items).sort((a, b) => a.created_at.localeCompare(b.created_at));
}

function sortArtifacts(items: GeneratedArtifact[]): GeneratedArtifact[] {
  return byId(items).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function sortJobs(items: JobRun[]): JobRun[] {
  return byId(items).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function segmentFromEvent(event: OutboxEvent): TranscriptSegment | null {
  if (event.event_type !== 'transcript.segment.created') return null;
  return event.payload.segment ?? null;
}

export function meetingReducer(state: MeetingState, action: MeetingAction): MeetingState {
  switch (action.type) {
    case 'snapshotLoaded':
      return {
        ...state,
        meeting: action.snapshot.meeting,
        segments: sortSegments(action.snapshot.segments),
        artifacts: sortArtifacts(action.snapshot.artifacts),
        jobs: sortJobs(action.snapshot.jobs ?? []),
        events: sortEvents(action.snapshot.events),
        lastSnapshotAt: new Date().toISOString(),
      };
    case 'eventReceived': {
      const segment = segmentFromEvent(action.event);
      return {
        ...state,
        segments: segment ? sortSegments([...state.segments, segment]) : state.segments,
        events: sortEvents([...state.events, action.event]),
      };
    }
    case 'segmentCreated':
      return { ...state, segments: sortSegments([...state.segments, action.segment]) };
    case 'artifactRequested':
      return { ...state, artifacts: sortArtifacts([...state.artifacts, action.artifact]) };
    case 'jobsLoaded':
      return { ...state, jobs: sortJobs([...state.jobs, ...action.jobs]) };
    case 'meetingEnded':
      return { ...state, meeting: action.meeting };
    case 'connectionChanged':
      return { ...state, connectionStatus: action.status };
    default:
      return state;
  }
}
