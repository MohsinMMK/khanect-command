import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GlobalMemorySearch } from './GlobalMemorySearch';

vi.mock('../api', async () => ({
  completeActionItem: vi.fn(),
  searchWorkspaceMemory: vi.fn(),
}));

import { completeActionItem, searchWorkspaceMemory, type WorkspaceSearchResponse } from '../api';

const mockedSearchWorkspaceMemory = vi.mocked(searchWorkspaceMemory);
const mockedCompleteActionItem = vi.mocked(completeActionItem);

function searchResponse(overrides: Partial<WorkspaceSearchResponse> = {}): WorkspaceSearchResponse {
  return {
    query: 'latency',
    results: [
      {
        id: 'result-action',
        text: 'Latency risk action item',
        source_type: 'action_item',
        source_id: 'action-1',
        meeting_id: 'meeting-1',
        meeting_title: 'Beta readiness',
        title: 'Document latency risk',
        snippet: 'Owner must add beta note.',
        score: 0.93,
        distance: 0.07,
        method: 'vector',
        explain: {
          query_tokens: ['latency'],
          matched_fields: ['title', 'description'],
          reason: 'Cosine distance on workspace corpus vectors',
          provider_status: 'embedding_ok',
          method: 'vector',
        },
        metadata: { status: 'open', owner_label: 'Ravi', completed_at: null, created_at: '2026-05-24T00:00:00.000Z', completion_notes: '' },
      },
      {
        id: 'result-decision',
        text: 'Decision text',
        source_type: 'decision',
        source_id: 'decision-1',
        meeting_id: 'meeting-2',
        meeting_title: 'Architecture review',
        title: 'Accept CPU-only beta scope',
        snippet: 'Keep CPU promises honest.',
        score: 0.88,
        method: 'vector',
        explain: {
          query_tokens: ['latency'],
          matched_fields: ['title'],
          reason: 'Cosine distance on workspace corpus vectors',
          provider_status: 'embedding_ok',
          method: 'vector',
        },
        metadata: { status: 'accepted', decided_by: 'Ada', created_at: '2026-05-24T00:00:00.000Z' },
      },
    ],
    ...overrides,
  };
}

describe('GlobalMemorySearch', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedSearchWorkspaceMemory.mockResolvedValue(searchResponse());
    mockedCompleteActionItem.mockResolvedValue({
      id: 'action-1',
      workspace: 'workspace-1',
      meeting: 'meeting-1',
      transcript_segment: null,
      title: 'Document latency risk',
      description: 'Owner must add beta note.',
      status: 'done',
      source: 'manual',
      owner_label: 'Ravi',
      due_at: null,
      completed_at: '2026-05-24T00:00:00.000Z',
      confidence: null,
      metadata: { completion_notes: 'Finished after beta review.' },
      created_at: '2026-05-24T00:00:00.000Z',
      updated_at: '2026-05-24T00:00:00.000Z',
    });
  });

  it('runs workspace query, groups results, and opens meeting from result', async () => {
    const user = userEvent.setup();
    const onOpenMeeting = vi.fn();

    render(<GlobalMemorySearch open onOpenChange={vi.fn()} workspaceReady onOpenMeeting={onOpenMeeting} />);

    await user.type(screen.getByLabelText('Search workspace memory'), 'latency');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    await screen.findByText('Document latency risk');
    expect(mockedSearchWorkspaceMemory).toHaveBeenCalledWith({ q: 'latency', limit: 10 });
    expect(screen.getByText('Beta readiness')).toBeInTheDocument();
    expect(screen.getByText('Architecture review')).toBeInTheDocument();
    expect(screen.getAllByText('Action').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Decision').length).toBeGreaterThan(0);

    await user.click(screen.getAllByRole('button', { name: 'Open meeting' })[1]);
    expect(onOpenMeeting).toHaveBeenCalledWith('meeting-2');
  });

  it('completes action item with optional notes, updates visible state, and refreshes current meeting callback', async () => {
    const user = userEvent.setup();
    const onCurrentMeetingActionItemCompleted = vi.fn();
    render(<GlobalMemorySearch open onOpenChange={vi.fn()} workspaceReady selectedMeetingId="meeting-1" onOpenMeeting={vi.fn()} onCurrentMeetingActionItemCompleted={onCurrentMeetingActionItemCompleted} />);

    await user.type(screen.getByLabelText('Search workspace memory'), 'latency');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    await screen.findByText('Document latency risk');

    await user.type(screen.getByLabelText('Completion notes for Document latency risk'), 'Finished after beta review.');
    await user.click(screen.getByRole('button', { name: 'Complete' }));

    await waitFor(() => expect(mockedCompleteActionItem).toHaveBeenCalledWith('action-1', {
      status: 'done',
      completion_notes: 'Finished after beta review.',
    }));
    expect(onCurrentMeetingActionItemCompleted).toHaveBeenCalledWith('meeting-1', 'action-1');
    expect(await screen.findByText('Saved notes: Finished after beta review.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Completed' })).toBeDisabled();
  });

  it('updates duplicate action-item rows together by source id', async () => {
    const user = userEvent.setup();
    mockedSearchWorkspaceMemory.mockResolvedValue(searchResponse({
      results: [
        searchResponse().results[0],
        {
          ...searchResponse().results[0],
          id: 'result-action-duplicate',
          text: 'Latency risk action item duplicate chunk',
          snippet: 'Second chunk for same action item.',
        },
      ],
    }));

    render(<GlobalMemorySearch open onOpenChange={vi.fn()} workspaceReady onOpenMeeting={vi.fn()} />);

    await user.type(screen.getByLabelText('Search workspace memory'), 'latency');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    await screen.findAllByText('Document latency risk');

    await user.type(screen.getAllByLabelText('Completion notes for Document latency risk')[0], 'Finished after beta review.');
    await user.click(screen.getAllByRole('button', { name: 'Complete' })[0]);

    await waitFor(() => expect(mockedCompleteActionItem).toHaveBeenCalledWith('action-1', {
      status: 'done',
      completion_notes: 'Finished after beta review.',
    }));
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Completed' })).toHaveLength(2));
  });

  it('shows honest empty state when search returns no matches', async () => {
    const user = userEvent.setup();
    mockedSearchWorkspaceMemory.mockResolvedValue({ query: 'nonexistent', results: [] });

    render(<GlobalMemorySearch open onOpenChange={vi.fn()} workspaceReady onOpenMeeting={vi.fn()} />);

    await user.type(screen.getByLabelText('Search workspace memory'), 'nonexistent');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    expect(await screen.findByText('No workspace memory matches. Try another term.')).toBeInTheDocument();
  });

  it('shows workspace setup guidance when no active workspace exists', () => {
    render(<GlobalMemorySearch open onOpenChange={vi.fn()} workspaceReady={false} onOpenMeeting={vi.fn()} />);

    expect(screen.getByText('Workspace-wide search stays locked until team space is ready.')).toBeInTheDocument();
  });
});
