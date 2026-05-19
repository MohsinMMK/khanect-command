import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { OutboxEvent } from '../api';
import { ActivityFeed } from './ActivityFeed';

const now = '2026-05-16T00:00:00.000Z';

function event(overrides: Partial<OutboxEvent> = {}): OutboxEvent {
  return {
    id: 'event-1',
    workspace: 'workspace-1',
    aggregate_type: 'artifact',
    aggregate_id: 'artifact-1',
    event_type: 'artifact.failed',
    payload: { kind: 'canvas', error: 'Canvas generation failed' },
    published_at: null,
    created_at: now,
    ...overrides,
  };
}

describe('ActivityFeed', () => {
  it('surfaces artifact failure errors in activity text', () => {
    render(<ActivityFeed events={[event()]} />);

    expect(screen.getByText('canvas failed: Canvas generation failed')).toBeInTheDocument();
  });
});
