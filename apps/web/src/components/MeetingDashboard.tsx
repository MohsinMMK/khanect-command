import { useCallback, useEffect, useReducer, useState } from 'react';
import {
  createTranscriptSegment,
  endMeeting,
  getMeetingSnapshot,
  listCommands,
  listJobs,
  requestArtifact,
  requestMeetingCommand,
  type GeneratedArtifact,
  type Meeting,
} from '../api';
import { connectMeetingSocket } from '../meetingSocket';
import { initialMeetingState, meetingReducer } from '../meetingReducer';
import { ActivityFeed } from './ActivityFeed';
import { ArtifactPanel } from './ArtifactPanel';
import { CommandPanel } from './CommandPanel';
import { JobStatusPanel } from './JobStatusPanel';
import { MeetingMemorySearch } from './MeetingMemorySearch';
import { TranscriptPanel } from './TranscriptPanel';

type Props = {
  meetingId: string;
  onMeetingUpdated: (meeting: Meeting) => void;
  busy?: boolean;
};

export function MeetingDashboard({ meetingId, onMeetingUpdated, busy: parentBusy = false }: Props) {
  const [state, dispatch] = useReducer(meetingReducer, initialMeetingState);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isBusy = busy || parentBusy;

  const loadSnapshot = useCallback(async () => {
    const snapshot = await getMeetingSnapshot(meetingId);
    dispatch({ type: 'snapshotLoaded', snapshot });
    onMeetingUpdated(snapshot.meeting);
    return snapshot;
  }, [meetingId]);

  useEffect(() => {
    let alive = true;
    setError('');
    dispatch({ type: 'connectionChanged', status: 'connecting' });
    loadSnapshot().catch((err) => alive && setError(String(err)));
    const cleanup = connectMeetingSocket({
      meetingId,
      onEvent: (event) => {
        dispatch({ type: 'eventReceived', event });
      },
      onResync: async () => {
        try {
          await loadSnapshot();
        } catch (err) {
          setError(String(err));
        }
      },
      onStatus: (status) => {
        dispatch({ type: 'connectionChanged', status });
      },
    });
    return () => {
      alive = false;
      cleanup();
    };
  }, [meetingId, loadSnapshot]);

  async function submitTranscript(speaker: string, text: string) {
    setBusy(true);
    setError('');
    try {
      const segment = await createTranscriptSegment({ meeting: meetingId, speaker, text });
      dispatch({ type: 'segmentCreated', segment });
      await loadSnapshot();
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  }

  async function finishMeeting() {
    setBusy(true);
    setError('');
    try {
      const meeting = await endMeeting(meetingId);
      dispatch({ type: 'meetingEnded', meeting });
      onMeetingUpdated(meeting);
      await loadSnapshot();
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  }

  async function refreshAsyncState() {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 700));
      await loadSnapshot();
      dispatch({ type: 'jobsLoaded', jobs: await listJobs(meetingId) });
      dispatch({ type: 'commandsLoaded', commands: await listCommands(meetingId) });
    }
  }

  async function createArtifact(kind: GeneratedArtifact['kind'], title: string) {
    setBusy(true);
    setError('');
    try {
      const artifact = await requestArtifact(meetingId, kind, title);
      dispatch({ type: 'artifactRequested', artifact });
      await refreshAsyncState();
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  }

  async function runCommand(commandText: string) {
    setBusy(true);
    setError('');
    try {
      const command = await requestMeetingCommand(meetingId, commandText);
      dispatch({ type: 'commandRequested', command });
      await refreshAsyncState();
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  }

  if (!state.meeting) {
    return <section className="dashboard-card"><h2>Loading meeting...</h2>{error && <p className="error">{error}</p>}</section>;
  }

  return (
    <section className="meeting-dashboard">
      <header className="dashboard-header">
        <div>
          <p className="eyebrow">Meeting Dashboard</p>
          <h2>{state.meeting.title}</h2>
          <p className="muted">Started {new Date(state.meeting.started_at).toLocaleString()}</p>
        </div>
        <div className="status-stack">
          <span className="badge" data-status={state.meeting.status}>{state.meeting.status}</span>
          <span className="badge" data-status={state.connectionStatus}>{state.connectionStatus}</span>
          <button onClick={finishMeeting} disabled={isBusy || state.meeting.status === 'ended'}>End meeting</button>
        </div>
      </header>
      {error && <p className="error">{error}</p>}
      <div className="dashboard-grid">
        <TranscriptPanel meeting={state.meeting} segments={state.segments} onSubmit={submitTranscript} busy={isBusy} />
        <MeetingMemorySearch segments={state.segments} decisions={state.decisions} actionItems={state.actionItems} summary={state.summary} artifacts={state.artifacts} commands={state.commands} />
        <CommandPanel commands={state.commands} onSubmit={runCommand} busy={isBusy} />
        <ActivityFeed events={state.events} />
        <JobStatusPanel jobs={state.jobs} />
        <ArtifactPanel meeting={state.meeting} artifacts={state.artifacts} onRequest={createArtifact} busy={isBusy} />
      </div>
    </section>
  );
}
