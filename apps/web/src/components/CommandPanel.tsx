import { useState } from 'react';
import type { MeetingCommand } from '../api';

type Props = {
  commands: MeetingCommand[];
  onSubmit: (commandText: string) => Promise<void>;
  busy?: boolean;
};

const examples = ['summarize this meeting', 'research CPU whisper benchmarks', 'create chart artifact'];

export function CommandPanel({ commands, onSubmit, busy = false }: Props) {
  const [commandText, setCommandText] = useState('');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const value = commandText.trim();
    if (!value || busy) return;
    try {
      await onSubmit(value);
      setCommandText('');
    } catch {
      // Parent owns visible error state. Keep text so user can retry/edit.
    }
  }

  function commandDetail(command: MeetingCommand): string {
    if (command.status === 'queued' && command.command_type === 'unsupported' && !command.result_text) return 'waiting for classifier/worker';
    return `${command.command_type} · ${command.result_text || 'Waiting for worker update.'}`;
  }

  return (
    <section className="dashboard-card command-panel">
      <h2>Commands</h2>
      <p className="muted">Queue supported meeting commands. UI shows queued/running/failed honestly; command jobs may finish later.</p>
      <form className="command-form" onSubmit={submit}>
        <textarea
          value={commandText}
          onChange={(event) => setCommandText(event.target.value)}
          placeholder="Try: summarize this meeting, research topic, create chart artifact"
          disabled={busy}
          maxLength={2000}
        />
        <div className="command-actions">
          <button type="submit" disabled={busy || !commandText.trim()}>Run command</button>
          <span className="muted">{commandText.length}/2000</span>
        </div>
      </form>
      <div className="command-examples" aria-label="Command examples">
        {examples.map((item) => (
          <button className="ghost-button" type="button" key={item} disabled={busy} onClick={() => setCommandText(item)}>{item}</button>
        ))}
      </div>
      {commands.length === 0 && <p className="muted">No commands yet.</p>}
      {commands.map((command) => (
        <article className="command-row" key={command.id}>
          <div>
            <strong>{command.command_text}</strong>
            <p>{commandDetail(command)}</p>
          </div>
          <span className="badge" data-status={command.status}>{command.status}</span>
          {command.error_message && <p className="error">{command.error_message}</p>}
        </article>
      ))}
    </section>
  );
}
