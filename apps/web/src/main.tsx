import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, Database, FileText, RadioTower, ServerCog, Workflow } from 'lucide-react';
import { getHealth, type Health } from './api';
import './styles.css';

const lanes = [
  { icon: FileText, label: 'Transcript', value: '5-10s chunks, durable segments' },
  { icon: Workflow, label: 'Reliability', value: 'Outbox, JobRun, idempotency' },
  { icon: Activity, label: 'Artifacts', value: 'Mermaid, charts, PPTX jobs' },
  { icon: RadioTower, label: 'Realtime', value: 'WebSocket + snapshot resync' },
];

function App() {
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getHealth().then(setHealth).catch((err) => setError(String(err)));
  }, []);

  return (
    <main className="shell">
      <section className="hero">
        <p className="eyebrow">Khanect Command</p>
        <h1>Meeting AI MVP foundation</h1>
        <p className="lede">
          Reliability-first meeting workspace for transcript memory, context retrieval,
          queued AI jobs, and generated artifacts on a CPU-only VPS.
        </p>
        <div className="status-pill" data-state={health?.status ?? 'pending'}>
          <ServerCog size={18} />
          API: {health?.status ?? (error ? 'unreachable' : 'checking')}
        </div>
      </section>

      <section className="grid" aria-label="Workflow lanes">
        {lanes.map(({ icon: Icon, label, value }) => (
          <article className="card" key={label}>
            <Icon size={24} />
            <div>
              <h2>{label}</h2>
              <p>{value}</p>
            </div>
          </article>
        ))}
      </section>

      <section className="panel">
        <Database size={22} />
        <div>
          <h2>Current phase</h2>
          <p>Backend core, reliability models, meeting APIs, RAG skeleton, providers, and artifact jobs are wired for MVP iteration.</p>
          {error && <p className="error">{error}</p>}
        </div>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
