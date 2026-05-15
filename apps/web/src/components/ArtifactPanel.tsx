import { useState } from 'react';
import type { GeneratedArtifact, Meeting } from '../api';

const kinds: GeneratedArtifact['kind'][] = ['mermaid', 'chart', 'pptx'];

type Props = {
  meeting: Meeting;
  artifacts: GeneratedArtifact[];
  onRequest: (kind: GeneratedArtifact['kind'], title: string) => Promise<void>;
  busy?: boolean;
};

export function ArtifactPanel({ meeting, artifacts, onRequest, busy = false }: Props) {
  const [kind, setKind] = useState<GeneratedArtifact['kind']>('chart');
  const [title, setTitle] = useState('');

  return (
    <section className="dashboard-card">
      <h2>Artifacts</h2>
      <form className="artifact-form" onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        await onRequest(kind, title.trim() || `${meeting.title} ${kind}`);
        setTitle('');
      }}>
        <select value={kind} onChange={(event) => setKind(event.target.value as GeneratedArtifact['kind'])} disabled={busy}>
          {kinds.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Artifact title" disabled={busy} />
        <button type="submit" disabled={busy}>Request</button>
      </form>
      {artifacts.length === 0 && <p className="muted">No artifacts yet.</p>}
      {artifacts.map((artifact) => (
        <article className="artifact-row" key={artifact.id}>
          <div>
            <strong>{artifact.title}</strong>
            <p>{artifact.kind}</p>
          </div>
          <span className="badge" data-status={artifact.status}>{artifact.status}</span>
          {artifact.error_message && <p className="error">{artifact.error_message}</p>}
        </article>
      ))}
    </section>
  );
}
