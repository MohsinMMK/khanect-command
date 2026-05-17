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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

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
    return (
      <Card>
        <CardHeader><CardTitle>Loading meeting...</CardTitle></CardHeader>
        {error && <CardContent><p className="text-destructive">{error}</p></CardContent>}
      </Card>
    );
  }

  return (
    <section className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardDescription>Meeting Dashboard</CardDescription>
          <CardTitle>{state.meeting.title}</CardTitle>
          <CardDescription>Started {new Date(state.meeting.started_at).toLocaleString()}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          <Badge data-status={state.meeting.status}>{state.meeting.status}</Badge>
          <Badge variant="outline" data-status={state.connectionStatus}>{state.connectionStatus}</Badge>
          <Button onClick={finishMeeting} disabled={isBusy || state.meeting.status === 'ended'}>End meeting</Button>
        </CardContent>
      </Card>
      {error && <p className="text-destructive">{error}</p>}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.65fr)]">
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
