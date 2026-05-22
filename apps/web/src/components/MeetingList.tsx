import { FormEvent, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { AddCircleIcon, Calendar01Icon, TextIcon } from '@hugeicons/core-free-icons';
import type { Meeting } from '../api';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

 type Props = {
  meetings: Meeting[];
  selectedMeetingId: string;
  busy?: boolean;
  onCreate: (title: string) => Promise<void>;
  onSelect: (meetingId: string) => void;
};

export function MeetingList({ meetings, selectedMeetingId, busy, onCreate, onSelect }: Props) {
  const [title, setTitle] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || busy) return;
    await onCreate(title.trim());
    setTitle('');
  }

  return (
    <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
      <Card>
        <CardHeader>
          <CardTitle><span className="inline-flex items-center gap-2"><HugeiconsIcon icon={AddCircleIcon} size={18} /> Create meeting</span></CardTitle>
          <CardDescription>One meeting = one call, transcript, summary, actions, and outputs.</CardDescription>
        </CardHeader>
        <CardContent>
          {meetings.length === 0 && (
            <Alert className="mb-4">
              <AlertTitle>Start here</AlertTitle>
              <AlertDescription>Create a meeting, then use sample transcript if you want a fast demo.</AlertDescription>
            </Alert>
          )}
          <form onSubmit={submit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="meeting-title"><span className="inline-flex items-center gap-1.5"><HugeiconsIcon icon={TextIcon} size={14} /> Title</span></FieldLabel>
                <Input id="meeting-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Beta planning meeting" disabled={busy} />
              </Field>
              <Button type="submit" disabled={busy || !title.trim()}><HugeiconsIcon icon={AddCircleIcon} data-icon="inline-start" /> Create</Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle><span className="inline-flex items-center gap-2"><HugeiconsIcon icon={Calendar01Icon} size={18} /> Meetings</span></CardTitle>
          <CardDescription>{meetings.length} workspace meetings</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {meetings.length === 0 && (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>No meetings yet</EmptyTitle>
                <EmptyDescription>Create a meeting above. Then paste notes or use sample transcript.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          {meetings.map((meeting) => (
            <Button
              type="button"
              variant={meeting.id === selectedMeetingId ? 'default' : 'outline'}
              className="justify-between"
              data-active={meeting.id === selectedMeetingId}
              key={meeting.id}
              onClick={() => onSelect(meeting.id)}
              disabled={busy}
            >
              <HugeiconsIcon icon={Calendar01Icon} size={16} />
              <span>{meeting.title}</span>
              <Badge variant={meeting.id === selectedMeetingId ? 'secondary' : 'outline'}>{meeting.status}</Badge>
            </Button>
          ))}
        </CardContent>
      </Card>
    </aside>
  );
}
