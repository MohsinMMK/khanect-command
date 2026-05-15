import { FormEvent, useState } from 'react';
import type { Meeting, TranscriptSegment } from '../api';

type Props = {
  meeting: Meeting;
  segments: TranscriptSegment[];
  onSubmit: (speaker: string, text: string) => Promise<void>;
  busy?: boolean;
};

export function TranscriptPanel({ meeting, segments, onSubmit, busy = false }: Props) {
  const [speaker, setSpeaker] = useState('');
  const [text, setText] = useState('');
  const ended = meeting.status === 'ended';

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim() || ended || busy) return;
    await onSubmit(speaker.trim(), text.trim());
    setText('');
  }

  return (
    <section className="dashboard-card transcript-panel">
      <h2>Transcript timeline</h2>
      <form className="transcript-form" onSubmit={submit}>
        <input value={speaker} onChange={(event) => setSpeaker(event.target.value)} placeholder="Speaker" disabled={ended || busy} />
        <textarea value={text} onChange={(event) => setText(event.target.value)} placeholder={ended ? 'Meeting ended' : 'Add transcript text'} disabled={ended || busy} />
        <button type="submit" disabled={ended || busy || !text.trim()}>Add transcript</button>
      </form>
      <div className="timeline">
        {segments.length === 0 && <p className="muted">No transcript yet.</p>}
        {segments.map((segment) => (
          <article className="timeline-row" key={segment.id}>
            <strong>{segment.speaker || 'Unknown speaker'}</strong>
            <p>{segment.text}</p>
            <small>{new Date(segment.created_at).toLocaleString()}</small>
          </article>
        ))}
      </div>
    </section>
  );
}
