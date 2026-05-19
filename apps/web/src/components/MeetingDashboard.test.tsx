import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GeneratedArtifact, Meeting, MeetingCommand, MeetingSnapshot, TranscriptSegment } from '../api';
import { MeetingDashboard } from './MeetingDashboard';

vi.mock('../api', async () => {
  return {
    createTranscriptSegment: vi.fn(),
    endMeeting: vi.fn(),
    getMeetingCanvasScene: vi.fn(),
    getMeetingSnapshot: vi.fn(),
    listCommands: vi.fn(),
    listJobs: vi.fn(),
    resolveApproval: vi.fn(),
    requestArtifact: vi.fn(),
    requestMeetingCommand: vi.fn(),
    startAgenticWorkflow: vi.fn(),
    updateCanvasScene: vi.fn(),
    uploadAudioChunk: vi.fn(),
  };
});

vi.mock('../meetingSocket', () => ({
  connectMeetingSocket: vi.fn(() => vi.fn()),
}));

import { createTranscriptSegment, getMeetingCanvasScene, getMeetingSnapshot, listCommands, listJobs, requestArtifact, requestMeetingCommand, startAgenticWorkflow, updateCanvasScene, uploadAudioChunk } from '../api';
import { connectMeetingSocket } from '../meetingSocket';

const now = '2026-05-16T00:00:00.000Z';

function meeting(overrides: Partial<Meeting> = {}): Meeting {
  return {
    id: 'meeting-1',
    workspace: 'workspace-1',
    title: 'Beta Readiness',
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
    text: 'Stabilize tests.',
    source: 'manual',
    start_ms: 0,
    end_ms: 1000,
    confidence: null,
    revision: 1,
    created_at: now,
    ...overrides,
  };
}

function artifact(overrides: Partial<GeneratedArtifact> = {}): GeneratedArtifact {
  return {
    id: 'artifact-1',
    workspace: 'workspace-1',
    meeting: 'meeting-1',
    kind: 'chart',
    title: 'Beta chart',
    status: 'queued',
    content_json: {},
    file_path: '',
    has_file: false,
    download_url: '',
    error_message: '',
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
    workflow_runs: [],
    tool_calls: [],
    approval_requests: [],
    memory_proposals: [],
    agent_activity: [],
    simulation_outputs: [],
    events: [],
    ...overrides,
  };
}

const mockedGetMeetingCanvasScene = vi.mocked(getMeetingCanvasScene);
const mockedSnapshot = vi.mocked(getMeetingSnapshot);
const mockedCreateTranscriptSegment = vi.mocked(createTranscriptSegment);
const mockedRequestCommand = vi.mocked(requestMeetingCommand);
const mockedRequestArtifact = vi.mocked(requestArtifact);
const mockedStartAgenticWorkflow = vi.mocked(startAgenticWorkflow);
const mockedUpdateCanvasScene = vi.mocked(updateCanvasScene);
const mockedUploadAudioChunk = vi.mocked(uploadAudioChunk);
const mockedListJobs = vi.mocked(listJobs);
const mockedListCommands = vi.mocked(listCommands);
const mockedConnectMeetingSocket = vi.mocked(connectMeetingSocket);

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.clearAllMocks();
  mockedSnapshot.mockResolvedValue(snapshot());
  mockedCreateTranscriptSegment.mockResolvedValue(segment());
  mockedRequestCommand.mockResolvedValue(command());
  mockedRequestArtifact.mockResolvedValue(artifact());
  mockedGetMeetingCanvasScene.mockResolvedValue({
    id: 'scene-1',
    workspace: 'workspace-1',
    meeting: 'meeting-1',
    artifact: null,
    source_type: 'manual',
    source_text: '',
    scene_json: {},
    version: 3,
    status: 'ready',
    last_error: '',
    created_at: now,
    updated_at: now,
  });
  mockedUpdateCanvasScene.mockResolvedValue({
    id: 'scene-1',
    workspace: 'workspace-1',
    meeting: 'meeting-1',
    artifact: 'artifact-1',
    source_type: 'artifact',
    source_text: '',
    scene_json: {},
    version: 4,
    status: 'ready',
    last_error: '',
    created_at: now,
    updated_at: now,
  });
  mockedStartAgenticWorkflow.mockResolvedValue({
    id: 'workflow-1',
    workspace: 'workspace-1',
    meeting: 'meeting-1',
    job: 'job-1',
    workflow_type: 'war_room',
    status: 'queued',
    metadata: {},
    created_at: now,
    updated_at: now,
  });
  mockedUploadAudioChunk.mockResolvedValue({
    id: 'audio-1',
    workspace: 'workspace-1',
    meeting: 'meeting-1',
    storage_path: '',
    start_ms: 0,
    end_ms: 1000,
    status: 'queued',
    attempts: 0,
    last_error: '',
    created_at: now,
  });
  mockedListJobs.mockResolvedValue([]);
  mockedListCommands.mockResolvedValue([]);
  mockedConnectMeetingSocket.mockReturnValue(vi.fn());
});

afterEach(() => {
  vi.useRealTimers();
});

describe('MeetingDashboard', () => {
  it('loads snapshot, renders meeting memory search, and connects socket', async () => {
    const onMeetingUpdated = vi.fn();
    render(<MeetingDashboard meetingId="meeting-1" onMeetingUpdated={onMeetingUpdated} />);

    expect(await screen.findByText('Beta Readiness')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Meeting memory search' })).toBeInTheDocument();
    expect(screen.getByLabelText('Search current meeting snapshot')).toBeInTheDocument();
    expect(onMeetingUpdated).toHaveBeenCalledWith(expect.objectContaining({ id: 'meeting-1' }));
    expect(mockedConnectMeetingSocket).toHaveBeenCalledWith(expect.objectContaining({ meetingId: 'meeting-1' }));
  });

  it('opens Khanect Canvas from current meeting', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onOpenCanvas = vi.fn();
    render(<MeetingDashboard meetingId="meeting-1" onMeetingUpdated={vi.fn()} onOpenCanvas={onOpenCanvas} />);

    await screen.findByText('Beta Readiness');
    await user.click(screen.getByRole('button', { name: 'Open Khanect Canvas' }));

    expect(onOpenCanvas).toHaveBeenCalledWith(expect.objectContaining({ id: 'meeting-1', title: 'Beta Readiness' }));
  });

  it('submits transcript text through API and reloads snapshot', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<MeetingDashboard meetingId="meeting-1" onMeetingUpdated={vi.fn()} />);

    await screen.findByText('Beta Readiness');
    await user.type(screen.getByPlaceholderText('Speaker'), 'Ada');
    await user.type(screen.getByPlaceholderText('Add transcript text'), 'Ship safer tests');
    await user.click(screen.getByRole('button', { name: 'Add transcript' }));

    await waitFor(() => expect(mockedCreateTranscriptSegment).toHaveBeenCalledWith({ meeting: 'meeting-1', speaker: 'Ada', text: 'Ship safer tests' }));
  });

  it('submits meeting commands through API', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<MeetingDashboard meetingId="meeting-1" onMeetingUpdated={vi.fn()} />);

    await screen.findByText('Beta Readiness');
    await user.click(screen.getByRole('button', { name: 'summarize this meeting' }));
    await user.click(screen.getByRole('button', { name: 'Run command' }));

    await waitFor(() => expect(mockedRequestCommand).toHaveBeenCalledWith('meeting-1', 'summarize this meeting'));
  });

  it('requests artifacts through API', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<MeetingDashboard meetingId="meeting-1" onMeetingUpdated={vi.fn()} />);

    await screen.findByText('Beta Readiness');
    await user.type(screen.getByPlaceholderText('Artifact title'), 'Launch chart');
    await user.click(screen.getByRole('button', { name: 'Request' }));

    await waitFor(() => expect(mockedRequestArtifact).toHaveBeenCalledWith('meeting-1', 'chart', 'Launch chart'));
  });

  it('attaches current canvas scene to an artifact', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    mockedSnapshot.mockResolvedValue(snapshot({ artifacts: [artifact({ status: 'ready' })] }));
    render(<MeetingDashboard meetingId="meeting-1" onMeetingUpdated={vi.fn()} />);

    await screen.findByText('Beta Readiness');
    await user.click(screen.getByRole('button', { name: 'Attach current canvas scene' }));

    await waitFor(() => expect(mockedGetMeetingCanvasScene).toHaveBeenCalledWith('meeting-1'));
    expect(mockedUpdateCanvasScene).toHaveBeenCalledWith('scene-1', {
      version: 3,
      artifact: 'artifact-1',
      source_type: 'artifact',
    });
  });

  it('starts the Agent War Room workflow through API', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<MeetingDashboard meetingId="meeting-1" onMeetingUpdated={vi.fn()} />);

    await screen.findByText('Beta Readiness');
    await user.click(screen.getByRole('tab', { name: 'War Room' }));
    await user.type(screen.getByPlaceholderText('Ask agent team what to evaluate'), 'Should we launch public beta?');
    await user.click(screen.getByRole('button', { name: 'Run workflow' }));

    await waitFor(() => expect(mockedStartAgenticWorkflow).toHaveBeenCalledWith('meeting-1', 'war_room', 'Should we launch public beta?'));
  });

  it('resyncs snapshot for queued/processing artifact socket states', async () => {
    render(<MeetingDashboard meetingId="meeting-1" onMeetingUpdated={vi.fn()} />);
    await screen.findByText('Beta Readiness');
    expect(mockedSnapshot).toHaveBeenCalledTimes(1);

    const options = mockedConnectMeetingSocket.mock.calls[0][0];
    options.onEvent({
      id: 'artifact-event-1',
      workspace: 'workspace-1',
      aggregate_type: 'artifact',
      aggregate_id: 'artifact-1',
      event_type: 'artifact.processing',
      payload: { artifact_id: 'artifact-1', meeting_id: 'meeting-1', kind: 'canvas', status: 'processing' },
      published_at: null,
      created_at: now,
    });

    await waitFor(() => expect(mockedSnapshot).toHaveBeenCalledTimes(2));
  });

  it('dispatches socket events into visible transcript state', async () => {
    render(<MeetingDashboard meetingId="meeting-1" onMeetingUpdated={vi.fn()} />);
    await screen.findByText('Beta Readiness');

    const options = mockedConnectMeetingSocket.mock.calls[0][0];
    options.onEvent({
      id: 'event-1',
      workspace: 'workspace-1',
      aggregate_type: 'transcript_segment',
      aggregate_id: 'segment-2',
      event_type: 'transcript.segment.created',
      payload: { segment: segment({ id: 'segment-2', text: 'Live update landed.' }) },
      published_at: null,
      created_at: now,
    });

    await waitFor(() => expect(screen.getAllByText('Live update landed.').length).toBeGreaterThanOrEqual(1));
  });
});
