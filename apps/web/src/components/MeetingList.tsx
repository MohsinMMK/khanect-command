import { FormEvent, useState } from 'react';
import { PlusCircle } from 'lucide-react';
import type { Meeting } from '../api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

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
    <aside className="meeting-sidebar">
      <Card>
        <CardHeader>
          <CardTitle>Create meeting</CardTitle>
          <CardDescription>Start fresh meeting workspace.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="compact-form" onSubmit={submit}>
            <Label htmlFor="meeting-title">Title</Label>
            <Input id="meeting-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Weekly review" disabled={busy} />
            <Button type="submit" disabled={busy || !title.trim()}><PlusCircle size={16} /> Create</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Meetings</CardTitle>
          <CardDescription>{meetings.length} workspace meetings</CardDescription>
        </CardHeader>
        <CardContent className="meeting-list">
          {meetings.length === 0 && <p className="muted">No meetings yet.</p>}
          {meetings.map((meeting) => (
            <Button
              type="button"
              variant={meeting.id === selectedMeetingId ? 'default' : 'outline'}
              className="meeting-list-item"
              data-active={meeting.id === selectedMeetingId}
              key={meeting.id}
              onClick={() => onSelect(meeting.id)}
              disabled={busy}
            >
              <span>{meeting.title}</span>
              <Badge variant={meeting.id === selectedMeetingId ? 'secondary' : 'outline'}>{meeting.status}</Badge>
            </Button>
          ))}
        </CardContent>
      </Card>
    </aside>
  );
}
