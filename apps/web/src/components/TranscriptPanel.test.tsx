import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TranscriptPanel } from './TranscriptPanel';
import type { Meeting, TranscriptSegment } from '../api';

const meeting: Meeting = {
  id: 'meeting-1',
  workspace: 'workspace-1',
  title: 'Beta Readiness',
  status: 'active',
  started_at: '2026-05-18T00:00:00.000Z',
  ended_at: null,
  created_at: '2026-05-18T00:00:00.000Z',
  updated_at: '2026-05-18T00:00:00.000Z',
};

const segments: TranscriptSegment[] = [
  {
    id: 'segment-1',
    workspace: 'workspace-1',
    meeting: 'meeting-1',
    speaker: 'Priya',
    text: 'Main blocker is onboarding.',
    start_ms: 0,
    end_ms: 1000,
    source: 'manual',
    confidence: null,
    revision: 1,
    created_at: '2026-05-18T00:01:00.000Z',
  },
];

describe('TranscriptPanel evidence highlight', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('highlights transcript segment opened from canvas evidence', async () => {
    window.sessionStorage.setItem('khanect.transcriptEvidenceTarget', JSON.stringify({ meetingId: 'meeting-1', segmentId: 'segment-1' }));

    render(<TranscriptPanel meeting={meeting} segments={segments} onSubmit={vi.fn()} />);

    expect(await screen.findByLabelText('Highlighted transcript evidence source')).toHaveTextContent('Main blocker is onboarding.');
    await waitFor(() => expect(window.sessionStorage.getItem('khanect.transcriptEvidenceTarget')).toBeNull());
  });
});
