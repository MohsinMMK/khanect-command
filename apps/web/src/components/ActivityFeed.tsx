import type { OutboxEvent } from '../api';
import { HugeiconsIcon } from '@hugeicons/react';
import { Activity03Icon } from '@hugeicons/core-free-icons';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';

function summarize(event: OutboxEvent): string {
  if (event.event_type === 'transcript.segment.created') return event.payload.segment?.text ?? 'Transcript segment added';
  if (event.event_type === 'meeting.ended') return 'Meeting ended';
  if (event.event_type.startsWith('artifact.')) {
    const state = event.event_type.split('.')[1];
    const error = typeof event.payload.error === 'string' && event.payload.error ? `: ${event.payload.error}` : '';
    return `${event.payload.kind ?? 'artifact'} ${state}${error}`;
  }
  return JSON.stringify(event.payload).slice(0, 120);
}

export function ActivityFeed({ events }: { events: OutboxEvent[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle><span className="inline-flex items-center gap-2"><HugeiconsIcon icon={Activity03Icon} size={18} /> Activity</span></CardTitle>
        <CardDescription>Durable outbox events received by this client.</CardDescription>
      </CardHeader>
      <CardContent className="flex max-h-80 flex-col gap-3 overflow-auto">
        {events.length === 0 && (
          <Empty>
            <EmptyMedia variant="icon"><HugeiconsIcon icon={Activity03Icon} size={24} /></EmptyMedia>
            <EmptyHeader>
              <EmptyTitle>No activity yet</EmptyTitle>
              <EmptyDescription>Outbox events appear here as they arrive.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {events.map((event) => (
          <article className="grid gap-2 rounded-lg border p-3" key={event.id}>
            <Badge variant="outline">{event.event_type}</Badge>
            <p>{summarize(event)}</p>
            <small className="text-muted-foreground">{new Date(event.created_at).toLocaleString()}</small>
          </article>
        ))}
      </CardContent>
    </Card>
  );
}
