import { useCallback, useEffect, useReducer, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Activity03Icon,
  AiBrain01Icon,
  AlertDiamondIcon,
  Calendar01Icon,
  File02Icon,
  FolderSearchIcon,
  Loading03Icon,
  Message02Icon,
  Microphone,
  PlayIcon,
  Presentation01Icon,
  Search01Icon,
  StopIcon,
  WorkflowSquare03Icon,
} from '@hugeicons/core-free-icons';
import {
  createTranscriptSegment,
  endMeeting,
  getMeetingCanvasScene,
  getMeetingSnapshot,
  listCommands,
  listJobs,
  resolveApproval,
  requestArtifact,
  requestMeetingCommand,
  updateCanvasScene,
  startAgenticWorkflow,
  uploadAudioChunk,
  type GeneratedArtifact,
  type Meeting,
  type WorkflowRun,
} from '../api';
import { mermaidSourceFromArtifactContent } from '../canvas/mermaidSource';
import { connectMeetingSocket } from '../meetingSocket';
import { initialMeetingState, meetingReducer } from '../meetingReducer';
import { ActivityFeed } from './ActivityFeed';
import { AgentWarRoomPanel } from './AgentWarRoomPanel';
import { ArtifactPanel } from './ArtifactPanel';
import { CommandPanel } from './CommandPanel';
import { JobStatusPanel } from './JobStatusPanel';
import { MeetingMemorySearch } from './MeetingMemorySearch';
import { TranscriptPanel } from './TranscriptPanel';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

 type Props = {
  meetingId: string;
  onMeetingUpdated: (meeting: Meeting) => void;
  onOpenCanvas?: (meeting: Meeting) => void;
  onOpenCanvasScene?: (sceneId: string) => void;
  busy?: boolean;
};

export function MeetingDashboard({ meetingId, onMeetingUpdated, onOpenCanvas, onOpenCanvasScene, busy: parentBusy = false }: Props) {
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
        if (['artifact.queued', 'artifact.processing', 'artifact.ready', 'artifact.failed', 'research.completed', 'research.failed', 'workflow.run.paused_for_approval', 'workflow.run.failed', 'approval.approved', 'approval.rejected'].includes(event.event_type)) {
          void loadSnapshot().catch((err) => setError(String(err)));
        }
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

  async function submitAudioChunk(chunk: Blob, timing: { start_ms: number; end_ms: number }) {
    setBusy(true);
    setError('');
    try {
      await uploadAudioChunk({
        meeting: meetingId,
        file: chunk,
        start_ms: timing.start_ms,
        end_ms: timing.end_ms,
        filename: `meeting-${meetingId}-${Date.now()}.webm`,
      });
      await refreshAsyncState();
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

  async function attachCanvasSceneToArtifact(artifactId: string) {
    setBusy(true);
    setError('');
    try {
      const artifact = state.artifacts.find((item) => item.id === artifactId);
      const mermaidSource = artifact?.kind === 'mermaid' ? mermaidSourceFromArtifactContent(artifact.content_json) : '';
      if (artifact?.kind === 'mermaid' && !mermaidSource) {
        throw new Error('Mermaid artifact source is missing. Regenerate the artifact before opening it in canvas.');
      }
      const scene = await getMeetingCanvasScene(meetingId);
      await updateCanvasScene(scene.id, {
        version: scene.version,
        artifact: artifactId,
        source_type: mermaidSource ? 'mermaid' : 'artifact',
        ...(mermaidSource ? { source_text: mermaidSource } : {}),
      });
      await loadSnapshot();
    } catch (err) {
      setError(String(err));
      throw err;
    } finally {
      setBusy(false);
    }
  }

  async function openArtifactInCanvas(artifactId: string) {
    await attachCanvasSceneToArtifact(artifactId);
    const scene = await getMeetingCanvasScene(meetingId);
    onOpenCanvasScene?.(scene.id);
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

  async function runAgenticWorkflow(workflowType: WorkflowRun['workflow_type'], prompt: string) {
    setBusy(true);
    setError('');
    try {
      const workflow = await startAgenticWorkflow(meetingId, workflowType, prompt);
      dispatch({ type: 'agenticWorkflowRequested', workflow });
      await refreshAsyncState();
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  }

  async function submitApproval(approvalId: string, decision: 'approved' | 'rejected', reason: string) {
    setBusy(true);
    setError('');
    try {
      const approval = await resolveApproval(approvalId, decision, reason);
      dispatch({ type: 'approvalResolved', approval });
      await loadSnapshot();
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  }

  if (!state.meeting) {
    return (
      <Card>
        <CardHeader><CardTitle><HugeiconsIcon icon={Loading03Icon} size={18} className="inline animate-spin mr-2" /> Loading meeting...</CardTitle></CardHeader>
        {error && <CardContent><p className="text-destructive">{error}</p></CardContent>}
      </Card>
    );
  }

  const meetingProgress = Math.min(100, Math.round(((state.segments.length ? 1 : 0) + (state.summary ? 1 : 0) + (state.artifacts.length ? 1 : 0)) / 3 * 100));
  const nextStep = state.segments.length === 0
    ? 'Add transcript text first. Use sample transcript if you are testing.'
    : state.commands.length === 0
      ? 'Run “summarize this meeting” from Commands.'
      : state.artifacts.length === 0
        ? 'Generate an output from Outputs.'
        : 'Meeting workflow has capture, commands, and outputs.';

  return (
    <section className="flex flex-col gap-4">
      <Alert>
        <HugeiconsIcon icon={AlertDiamondIcon} size={16} className="shrink-0" />
        <AlertTitle>Next best step</AlertTitle>
        <AlertDescription>{nextStep}</AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex flex-col gap-1">
              <CardDescription><HugeiconsIcon icon={WorkflowSquare03Icon} size={16} /> Meeting workbench</CardDescription>
              <CardTitle className="font-heading text-2xl">{state.meeting.title}</CardTitle>
              <CardDescription>Started {new Date(state.meeting.started_at).toLocaleString()}</CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge data-status={state.meeting.status}>{state.meeting.status}</Badge>
              <Badge variant="outline" data-status={state.connectionStatus}>{state.connectionStatus}</Badge>
              <Button onClick={() => onOpenCanvas?.(state.meeting!)} disabled={isBusy}><HugeiconsIcon icon={WorkflowSquare03Icon} size={16} /> Open Khanect Canvas</Button>
              <Button onClick={finishMeeting} disabled={isBusy || state.meeting.status === 'ended'}><HugeiconsIcon icon={StopIcon} size={16} /> End meeting</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Progress value={meetingProgress} />
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-xl border p-3">
              <p className="text-sm text-muted-foreground"><HugeiconsIcon icon={File02Icon} size={14} /> Transcript chunks</p>
              <p className="text-2xl font-medium">{state.segments.length}</p>
            </div>
            <div className="rounded-xl border p-3">
              <p className="text-sm text-muted-foreground"><HugeiconsIcon icon={Message02Icon} size={14} /> Commands</p>
              <p className="text-2xl font-medium">{state.commands.length}</p>
            </div>
            <div className="rounded-xl border p-3">
              <p className="text-sm text-muted-foreground"><HugeiconsIcon icon={Presentation01Icon} size={14} /> Outputs</p>
              <p className="text-2xl font-medium">{state.artifacts.length}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Alert>
          <HugeiconsIcon icon={AlertDiamondIcon} size={16} className="shrink-0" />
          <AlertTitle>Meeting action failed</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 2xl:grid-cols-[minmax(300px,0.9fr)_minmax(380px,1.1fr)_minmax(340px,0.85fr)]">
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle><HugeiconsIcon icon={Microphone} size={16} /> 1. Capture</CardTitle>
              <CardDescription>Paste notes or transcript first. This creates meeting memory.</CardDescription>
            </CardHeader>
          </Card>
          <TranscriptPanel meeting={state.meeting} segments={state.segments} onSubmit={submitTranscript} onAudioChunk={submitAudioChunk} busy={isBusy} />
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle><HugeiconsIcon icon={Search01Icon} size={16} /> 2. Understand</CardTitle>
              <CardDescription>Search current meeting memory and watch live activity/job state.</CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="memory">
                <TabsList>
                  <TabsTrigger value="memory"><HugeiconsIcon icon={FolderSearchIcon} size={16} /> Memory</TabsTrigger>
                  <TabsTrigger value="war-room"><HugeiconsIcon icon={AiBrain01Icon} size={16} /> War Room</TabsTrigger>
                  <TabsTrigger value="activity"><HugeiconsIcon icon={Activity03Icon} size={16} /> Activity</TabsTrigger>
                  <TabsTrigger value="jobs"><HugeiconsIcon icon={WorkflowSquare03Icon} size={16} /> Jobs</TabsTrigger>
                </TabsList>
                <TabsContent value="memory" className="pt-4">
                  <MeetingMemorySearch segments={state.segments} decisions={state.decisions} actionItems={state.actionItems} summary={state.summary} artifacts={state.artifacts} commands={state.commands} contextUploads={state.contextUploads} researchTasks={state.researchTasks} researchResults={state.researchResults} />
                </TabsContent>
                <TabsContent value="war-room" className="pt-4">
                  <AgentWarRoomPanel workflows={state.workflowRuns} toolCalls={state.toolCalls} agentActivity={state.agentActivity} approvalRequests={state.approvalRequests} memoryProposals={state.memoryProposals} simulationOutputs={state.simulationOutputs} onStartWorkflow={runAgenticWorkflow} onResolveApproval={submitApproval} busy={isBusy} />
                </TabsContent>
                <TabsContent value="activity" className="pt-4">
                  <ScrollArea className="h-[32rem]">
                    <ActivityFeed events={state.events} />
                  </ScrollArea>
                </TabsContent>
                <TabsContent value="jobs" className="pt-4">
                  <ScrollArea className="h-[32rem]">
                    <JobStatusPanel jobs={state.jobs} />
                  </ScrollArea>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle><HugeiconsIcon icon={PlayIcon} size={16} /> 3. Act</CardTitle>
              <CardDescription>Run commands and generate outputs from meeting memory.</CardDescription>
            </CardHeader>
          </Card>
          <CommandPanel commands={state.commands} onSubmit={runCommand} busy={isBusy} />
          <Separator />
          <ArtifactPanel meeting={state.meeting} artifacts={state.artifacts} onRequest={createArtifact} onOpenCanvasScene={onOpenCanvasScene} onAttachCanvasScene={attachCanvasSceneToArtifact} onOpenArtifactInCanvas={openArtifactInCanvas} busy={isBusy} />
        </div>
      </div>
    </section>
  );
}
