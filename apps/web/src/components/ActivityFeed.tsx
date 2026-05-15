import type { OutboxEvent } from '../api';

function summarize(event: OutboxEvent): string {
  if (event.event_type === 'transcript.segment.created') return event.payload.segment?.text ?? 'Transcript segment added';
  if (event.event_type === 'meeting.ended') return 'Meeting ended';
  if (event.event_type.startsWith('artifact.')) return `${event.payload.kind ?? 'artifact'} ${event.event_type.split('.')[1]}`;
  return JSON.stringify(event.payload).slice(0, 120);
}

export function ActivityFeed({ events }: { events: OutboxEvent[] }) {
  return (
    <section className="dashboard-card">
      <h2>Activity</h2>
      <div className="activity-list">
        {events.length === 0 && <p className="muted">No activity yet.</p>}
        {events.map((event) => (
          <article className="activity-row" key={event.id}>
            <span className="badge">{event.event_type}</span>
            <p>{summarize(event)}</p>
            <small>{new Date(event.created_at).toLocaleString()}</small>
          </article>
        ))}
      </div>
    </section>
  );
}
