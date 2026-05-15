import React from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, Database, RadioTower, ServerCog } from 'lucide-react';
import './styles.css';

const statusCards = [
  { icon: ServerCog, label: 'Django API', value: 'Skeleton ready' },
  { icon: Database, label: 'Postgres + pgvector', value: 'Compose service' },
  { icon: Activity, label: 'Celery + Redis', value: 'Worker scaffold' },
  { icon: RadioTower, label: 'Realtime', value: 'Channels planned' },
];

function App() {
  return (
    <main className="shell">
      <section className="hero">
        <p className="eyebrow">Khanect Command</p>
        <h1>Meeting AI MVP foundation</h1>
        <p className="lede">
          Local stack scaffold for CPU-aware meeting transcription, workflow automation,
          durable artifacts, and reliability-first async jobs.
        </p>
      </section>

      <section className="grid" aria-label="Stack status">
        {statusCards.map(({ icon: Icon, label, value }) => (
          <article className="card" key={label}>
            <Icon size={24} />
            <div>
              <h2>{label}</h2>
              <p>{value}</p>
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
