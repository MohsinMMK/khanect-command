import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { ActionItem, GeneratedArtifact, MeetingCommand, MeetingDecision, MeetingSummary, TranscriptSegment, UploadedContext } from '../api';
import { MeetingMemorySearch } from './MeetingMemorySearch';

const now = '2026-05-16T00:00:00.000Z';

function segment(overrides: Partial<TranscriptSegment> = {}): TranscriptSegment {
  return {
    id: 'segment-1',
    workspace: 'workspace-1',
    meeting: 'meeting-1',
    speaker: 'Ada',
    text: 'Latency risk needs CPU-safe chunking.',
    source: 'manual',
    start_ms: 0,
    end_ms: 1000,
    confidence: null,
    revision: 1,
    created_at: now,
    ...overrides,
  };
}

function decision(overrides: Partial<MeetingDecision> = {}): MeetingDecision {
  return {
    id: 'decision-1',
    workspace: 'workspace-1',
    meeting: 'meeting-1',
    transcript_segment: null,
    title: 'Accept CPU-only beta scope',
    description: 'Decision keeps latency risk honest.',
    status: 'accepted',
    source: 'manual',
    decided_by: 'Mina',
    decided_at: now,
    confidence: null,
    metadata: {},
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

function actionItem(overrides: Partial<ActionItem> = {}): ActionItem {
  return {
    id: 'action-1',
    workspace: 'workspace-1',
    meeting: 'meeting-1',
    transcript_segment: null,
    title: 'Document latency risk',
    description: 'Owner must add beta note.',
    status: 'open',
    source: 'manual',
    owner_label: 'Ravi',
    due_at: null,
    completed_at: null,
    confidence: null,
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
    source: 'auto',
    revision: 2,
    summary_text: 'Team reviewed latency risk.',
    key_points: ['Current snapshot search only'],
    open_questions: ['How often should snapshot resync?'],
    context_refs: [],
    transcript_segment_count: 1,
    from_segment: null,
    to_segment: null,
    model_name: 'local-test',
    error_message: '',
    metadata: {},
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

function artifact(overrides: Partial<GeneratedArtifact> = {}): GeneratedArtifact {
  return {
    id: 'artifact-1',
    workspace: 'workspace-1',
    meeting: 'meeting-1',
    kind: 'chart',
    title: 'Latency risk chart',
    status: 'ready',
    content_json: { labels: ['risk'], values: [1] },
    file_path: '',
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
    command_text: 'summarize latency risk',
    command_type: 'summary_refresh',
    status: 'completed',
    result: {},
    result_text: 'Summary queued for current snapshot.',
    error_message: '',
    metadata: {},
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

function contextUpload(overrides: Partial<UploadedContext> = {}): UploadedContext {
  return {
    id: 'context-1',
    workspace: 'workspace-1',
    name: 'Beta pre-read',
    mime_type: 'text/plain',
    content: 'Brief source content',
    status: 'ready',
    brief_status: 'ready',
    pre_meeting_brief: 'Pre-meeting brief flags latency risk.',
    created_at: now,
    ...overrides,
  };
}

function renderSearch() {
  return render(
    <MeetingMemorySearch
      segments={[segment()]}
      decisions={[decision()]}
      actionItems={[actionItem()]}
      summary={summary()}
      artifacts={[artifact()]}
      commands={[command()]}
      contextUploads={[contextUpload()]}
    />,
  );
}

describe('MeetingMemorySearch', () => {
  it('searches transcript, decisions, actions, summary, artifacts, and commands from current snapshot', async () => {
    const user = userEvent.setup();
    renderSearch();

    expect(screen.getByText('Current snapshot only')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Search current meeting snapshot'), 'risk');

    expect(screen.getByText('Transcript')).toBeInTheDocument();
    expect(screen.getByText('Decision')).toBeInTheDocument();
    expect(screen.getByText('Action')).toBeInTheDocument();
    expect(screen.getByText('Summary')).toBeInTheDocument();
    expect(screen.getByText('Artifact')).toBeInTheDocument();
    expect(screen.getByText('Command')).toBeInTheDocument();
    expect(screen.getByText('Brief')).toBeInTheDocument();
    expect(screen.getByText('Accept CPU-only beta scope')).toBeInTheDocument();
    expect(screen.getByText('Latency risk chart')).toBeInTheDocument();
  });

  it('renders honest empty state when current snapshot has no matches', async () => {
    const user = userEvent.setup();
    renderSearch();

    await user.type(screen.getByLabelText('Search current meeting snapshot'), 'nonexistent');

    expect(screen.getByText('0 matches')).toBeInTheDocument();
    expect(screen.getByText('No current snapshot matches. Try another term or resync meeting data.')).toBeInTheDocument();
  });
});
