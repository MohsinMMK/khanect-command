import { useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { InformationCircleIcon, PlayIcon, SparklesIcon, TerminalIcon } from '@hugeicons/core-free-icons';
import type { MeetingCommand } from '../api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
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
    <Card>
      <CardHeader>
        <CardTitle><span className="inline-flex items-center gap-2"><HugeiconsIcon icon={TerminalIcon} size={18} /> Commands</span></CardTitle>
        <CardDescription>Queue meeting commands. Status moves queued → running → completed/failed.</CardDescription>
      </CardHeader>
      <CardContent>
        <Alert aria-label="Command beta guidance">
          <HugeiconsIcon icon={InformationCircleIcon} size={16} className="shrink-0" />
          <AlertTitle>Beta command guidance</AlertTitle>
          <AlertDescription>CPU-only latency: commands run async on CPU queues. No GPU or paid-API speed promise. Degraded mode: AI summaries and web research can be disabled or degraded until providers are approved and validated.</AlertDescription>
        </Alert>
        <form className="mt-4" onSubmit={submit}>
          <FieldGroup>
            <Field>
              <FieldLabel><span className="inline-flex items-center gap-1.5"><HugeiconsIcon icon={TerminalIcon} size={14} /> Command</span></FieldLabel>
              <Textarea
                value={commandText}
                onChange={(event) => setCommandText(event.target.value)}
                placeholder="Try: summarize this meeting, research topic, create chart artifact"
                disabled={busy}
                maxLength={2000}
              />
              <FieldDescription>{commandText.length}/2000</FieldDescription>
            </Field>
            <Button type="submit" disabled={busy || !commandText.trim()}><HugeiconsIcon icon={PlayIcon} size={16} /> Run command</Button>
          </FieldGroup>
        </form>
        <div className="mt-4 flex flex-wrap gap-2" aria-label="Command examples">
          {examples.map((item) => (
            <Button variant="outline" type="button" key={item} disabled={busy} onClick={() => setCommandText(item)}><HugeiconsIcon icon={SparklesIcon} size={12} /> {item}</Button>
          ))}
        </div>
        {commands.length === 0 && (
          <Empty>
            <EmptyMedia variant="icon"><HugeiconsIcon icon={TerminalIcon} size={24} /></EmptyMedia>
            <EmptyHeader>
              <EmptyTitle>No commands yet</EmptyTitle>
              <EmptyDescription>Run a command to queue async meeting work.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {commands.map((command) => (
          <article className="mt-3 grid gap-3 rounded-lg border p-3 md:grid-cols-[minmax(0,1fr)_auto]" data-status={command.status} key={command.id}>
            <div>
              <strong>{command.command_text}</strong>
              <p>{commandDetail(command)}</p>
              {command.status === 'failed' && <p className="text-destructive"><strong>Command failed.</strong> Result unavailable until provider/worker recovers.</p>}
              {isProviderDegraded(command) && <p className="text-destructive">Provider degraded or unavailable. AI/search output may be delayed or unavailable.</p>}
              {command.error_message && command.status !== 'failed' && <p className="text-destructive">{command.error_message}</p>}
            </div>
            <Badge data-status={command.status}>{command.status}</Badge>
          </article>
        ))}
      </CardContent>
    </Card>
  );
}
