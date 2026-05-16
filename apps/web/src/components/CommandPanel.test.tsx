import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { MeetingCommand } from '../api';
import { CommandPanel } from './CommandPanel';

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
    created_at: '2026-05-16T00:00:00.000Z',
    updated_at: '2026-05-16T00:00:00.000Z',
    ...overrides,
  };
}

describe('CommandPanel', () => {
  it('fills command text from examples and submits it', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<CommandPanel commands={[]} onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: 'summarize this meeting' }));
    await user.click(screen.getByRole('button', { name: 'Run command' }));

    expect(onSubmit).toHaveBeenCalledWith('summarize this meeting');
    expect(screen.getByPlaceholderText(/Try:/)).toHaveValue('');
  });

  it('submits typed command text', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<CommandPanel commands={[]} onSubmit={onSubmit} />);

    await user.type(screen.getByPlaceholderText(/Try:/), 'research deployment hardening');
    await user.click(screen.getByRole('button', { name: 'Run command' }));

    expect(onSubmit).toHaveBeenCalledWith('research deployment hardening');
  });

  it('does not submit while busy', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<CommandPanel commands={[]} onSubmit={onSubmit} busy />);

    expect(screen.getByRole('button', { name: 'Run command' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Run command' }));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('renders command status and errors honestly', () => {
    render(
      <CommandPanel
        onSubmit={vi.fn()}
        commands={[
          command({ id: 'queued', status: 'queued', command_text: 'summarize' }),
          command({ id: 'done', status: 'completed', command_text: 'research', result_text: 'Research complete.' }),
          command({ id: 'failed', status: 'failed', command_text: 'make deck', error_message: 'Provider unavailable' }),
        ]}
      />,
    );

    expect(screen.getByText('summarize')).toBeInTheDocument();
    expect(screen.getByText(/Research complete\./)).toBeInTheDocument();
    expect(screen.getByText('Provider unavailable')).toBeInTheDocument();
    expect(screen.getByText('failed')).toBeInTheDocument();
  });
});
