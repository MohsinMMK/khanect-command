import { FormEvent, useState } from 'react';
import { PlusCircle } from 'lucide-react';
import type { Meeting } from '../api';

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
      <form className="compact-form" onSubmit={submit}>
        <h2>Create meeting</h2>
        <label>
          Title
          <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Weekly review" disabled={busy} />
        </label>
        <button type="submit" disabled={busy || !title.trim()}><PlusCircle size={16} /> Create</button>
      </form>

      <div className="meeting-list">
        <h2>Meetings</h2>
        {meetings.length === 0 && <p className="muted">No meetings yet.</p>}
        {meetings.map((meeting) => (
          <button
            type="button"
            className="meeting-list-item"
            data-active={meeting.id === selectedMeetingId}
            key={meeting.id}
            onClick={() => onSelect(meeting.id)}
            disabled={busy}
          >
            <span>{meeting.title}</span>
            <small>{meeting.status}</small>
          </button>
        ))}
      </div>
    </aside>
  );
}
