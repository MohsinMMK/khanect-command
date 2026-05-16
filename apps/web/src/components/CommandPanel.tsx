import { useState } from 'react';
import type { MeetingCommand } from '../api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';

 type Props = {
  commands: MeetingCommand[];
  onSubmit: (commandText: string) => Promise<void>;
  busy?: boolean;
};

const examples = ['summarize this meeting', 'research CPU whisper benchmarks', 'create chart artifact'];

function isProviderDegraded(command: MeetingCommand): boolean {
  const text = `${command.result_text} ${command.error_message}`.toLowerCase();
  return text.includes('degraded') || text.includes('provider') || text.includes('unavailable') || text.includes('disabled');
}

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
    if (command.status === 'failed' && command.error_message) return `${command.command_type} · failed: ${command.error_message}`;
    return `${command.command_type} · ${command.result_text || 'Waiting for worker update.'}`;
  }

  return (
    <Card className="dashboard-card command-panel">
      <CardHeader>
        <CardTitle>Commands</CardTitle>
        <CardDescription>Queue meeting commands. Status moves queued → running → completed/failed.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="command-guidance" aria-label="Command beta guidance">
          <p><strong>Beta examples:</strong> summarize this meeting, research CPU whisper benchmarks, create chart artifact.</p>
          <p><strong>CPU-only latency:</strong> transcript and command work runs async on local CPU queues, so 5-10 second chunks can lag under load. No GPU or paid-API speed promise.</p>
          <p><strong>Degraded mode:</strong> AI summaries and web research may be disabled or degraded until Ollama/SearXNG are approved and validated.</p>
        </div>
        <form className="command-form" onSubmit={submit}>
          <Textarea
            value={commandText}
            onChange={(event) => setCommandText(event.target.value)}
            placeholder="Try: summarize this meeting, research topic, create chart artifact"
            disabled={busy}
            maxLength={2000}
          />
          <div className="command-actions">
            <Button type="submit" disabled={busy || !commandText.trim()}>Run command</Button>
            <span className="muted">{commandText.length}/2000</span>
          </div>
        </form>
        <div className="command-examples" aria-label="Command examples">
          {examples.map((item) => (
            <Button variant="outline" type="button" key={item} disabled={busy} onClick={() => setCommandText(item)}>{item}</Button>
          ))}
        </div>
        {commands.length === 0 && <p className="muted">No commands yet.</p>}
        {commands.map((command) => (
          <article className="command-row" data-status={command.status} key={command.id}>
            <div>
              <strong>{command.command_text}</strong>
              <p>{commandDetail(command)}</p>
              {command.status === 'failed' && <p className="error"><strong>Command failed.</strong> Result unavailable until provider/worker recovers.</p>}
              {isProviderDegraded(command) && <p className="error">Provider degraded or unavailable. AI/search output may be delayed or unavailable.</p>}
              {command.error_message && command.status !== 'failed' && <p className="error">{command.error_message}</p>}
            </div>
            <Badge data-status={command.status}>{command.status}</Badge>
          </article>
        ))}
      </CardContent>
    </Card>
  );
}
