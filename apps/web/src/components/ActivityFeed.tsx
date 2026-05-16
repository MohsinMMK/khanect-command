import type { OutboxEvent } from '../api';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

function summarize(event: OutboxEvent): string {
  if (event.event_type === 'transcript.segment.created') return event.payload.segment?.text ?? 'Transcript segment added';
  if (event.event_type === 'meeting.ended') return 'Meeting ended';
  if (event.event_type.startsWith('artifact.')) return `${event.payload.kind ?? 'artifact'} ${event.event_type.split('.')[1]}`;
  return JSON.stringify(event.payload).slice(0, 120);
}

export function ActivityFeed({ events }: { events: OutboxEvent[] }) {
  return (
    <Card className="dashboard-card">
      <CardHeader>
        <CardTitle>Activity</CardTitle>
        <CardDescription>Durable outbox events received by this client.</CardDescription>
      </CardHeader>
      <CardContent className="activity-list">
        {events.length === 0 && <p className="muted">No activity yet.</p>}
        {events.map((event) => (
          <article className="activity-row" key={event.id}>
            <Badge variant="outline">{event.event_type}</Badge>
            <p>{summarize(event)}</p>
            <small>{new Date(event.created_at).toLocaleString()}</small>
          </article>
        ))}
      </CardContent>
    </Card>
  );
}
