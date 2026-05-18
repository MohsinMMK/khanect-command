import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { GeneratedArtifact, Meeting } from '../api';
import { ArtifactPanel } from './ArtifactPanel';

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

function artifact(overrides: Partial<GeneratedArtifact> = {}): GeneratedArtifact {
  return {
    id: 'artifact-1',
    workspace: 'workspace-1',
    meeting: 'meeting-1',
    kind: 'chart',
    title: 'Segment chart',
    status: 'ready',
    content_json: { type: 'bar', data: [{ name: 'Transcript segments', value: 2 }] },
    file_path: '',
    has_file: false,
    download_url: '',
    canvas_scene: null,
    error_message: '',
    created_at: now,
    ...overrides,
  };
}

describe('ArtifactPanel', () => {
  it('renders preview and type-specific guidance for chart JSON artifacts', () => {
    render(<ArtifactPanel meeting={meeting()} artifacts={[artifact()]} onRequest={vi.fn()} />);

    expect(screen.getAllByText('Chart JSON').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Copy it into chart tooling/).length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: 'Preview' })).toBeInTheDocument();
    expect(screen.getByLabelText('Segment chart preview')).toHaveTextContent('Transcript segments');
    expect(screen.getByRole('button', { name: 'Copy preview' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Download preview' })).toBeInTheDocument();
  });

  it('copies mermaid preview text to clipboard', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });

    render(
      <ArtifactPanel
        meeting={meeting()}
        artifacts={[artifact({ kind: 'mermaid', title: 'Flow', content_json: { diagram: 'flowchart TD\n  A --> B' } })]}
        onRequest={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Copy preview' }));

    expect(writeText).toHaveBeenCalledWith('flowchart TD\n  A --> B');
    expect(await screen.findByRole('status')).toHaveTextContent('Copied preview to clipboard.');
  });

  it('shows honest unavailable state when generated content is missing', () => {
    render(<ArtifactPanel meeting={meeting()} artifacts={[artifact({ status: 'ready', content_json: {} })]} onRequest={vi.fn()} />);

    expect(screen.getByText(/No binary download is available/)).toBeInTheDocument();
    expect(screen.getByText(/Preview unavailable: generated content is not ready or was not returned/)).toBeInTheDocument();
    expect(screen.getByText(/Canvas scene not attached yet/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy preview' })).not.toBeInTheDocument();
  });

  it('opens attached canvas scene when artifact metadata exists', async () => {
    const user = userEvent.setup();
    const onOpenCanvasScene = vi.fn();
    render(<ArtifactPanel meeting={meeting()} artifacts={[artifact({ canvas_scene: 'scene-1' })]} onRequest={vi.fn()} onOpenCanvasScene={onOpenCanvasScene} />);

    await user.click(screen.getByRole('button', { name: 'Open attached canvas scene' }));

    expect(onOpenCanvasScene).toHaveBeenCalledWith('scene-1');
  });

  it('attaches current canvas scene when artifact has no scene metadata', async () => {
    const user = userEvent.setup();
    const onAttachCanvasScene = vi.fn().mockResolvedValue(undefined);
    render(<ArtifactPanel meeting={meeting()} artifacts={[artifact()]} onRequest={vi.fn()} onAttachCanvasScene={onAttachCanvasScene} />);

    await user.click(screen.getByRole('button', { name: 'Attach current canvas scene' }));

    expect(onAttachCanvasScene).toHaveBeenCalledWith('artifact-1');
  });

  it('shows PPTX outline and download action when binary is available', () => {
    render(
      <ArtifactPanel
        meeting={meeting()}
        artifacts={[artifact({ kind: 'pptx', title: 'Deck outline', content_json: { slides: [{ title: 'Beta Readiness', bullets: ['Decisions'] }] }, has_file: true, download_url: '/api/artifacts/artifact-1/download/' })]}
        onRequest={vi.fn()}
      />,
    );

    expect(screen.getAllByText('PPTX outline').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Download PPTX' })).toBeInTheDocument();
    expect(screen.getByLabelText('Deck outline preview')).toHaveTextContent('slides');
  });

  it('requests selected artifact type and clears title', async () => {
    const user = userEvent.setup();
    const onRequest = vi.fn().mockResolvedValue(undefined);
    render(<ArtifactPanel meeting={meeting()} artifacts={[]} onRequest={onRequest} />);

    await user.click(screen.getByLabelText('Artifact type'));
    await user.click(await screen.findByText('Mermaid diagram'));
    await user.type(screen.getByPlaceholderText('Artifact title'), 'Decision flow');
    await user.click(screen.getByRole('button', { name: 'Request' }));

    await waitFor(() => expect(onRequest).toHaveBeenCalledWith('mermaid', 'Decision flow'));
    expect(screen.getByPlaceholderText('Artifact title')).toHaveValue('');
  });
});
