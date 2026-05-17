import { FormEvent, useState } from 'react';
import type { Meeting, TranscriptSegment } from '../api';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

 type Props = {
  meeting: Meeting;
  segments: TranscriptSegment[];
  onSubmit: (speaker: string, text: string) => Promise<void>;
  busy?: boolean;
};

const sampleTranscript = `Alex: Today we need to decide if Khanect Command is ready for beta users.
Priya: Main blocker is user onboarding. People need clearer steps after login.
Alex: Decision: ship guided dashboard, meeting workbench, and settings split before wider beta.
Maya: Action item for Alex: prepare a two-minute product walkthrough by Friday.
Priya: Action item for Maya: verify OpenAI BYOK summary flow and local fallback.
Alex: Open question: should we add calendar import before or after first beta cohort?`;

export function TranscriptPanel({ meeting, segments, onSubmit, busy = false }: Props) {
  const [speaker, setSpeaker] = useState('');
  const [text, setText] = useState('');
  const ended = meeting.status === 'ended';

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim() || ended || busy) return;
    await onSubmit(speaker.trim(), text.trim());
    setText('');
  }

  return (
    <Card className="xl:row-span-3">
      <CardHeader>
        <CardTitle>Transcript timeline</CardTitle>
        <CardDescription>Paste meeting notes or transcript. This is what AI uses.</CardDescription>
      </CardHeader>
      <CardContent>
        {segments.length === 0 && !ended && (
          <Alert className="mb-4">
            <AlertTitle>First step: add meeting text</AlertTitle>
            <AlertDescription>Paste real notes, or use sample transcript to try summary/actions immediately.</AlertDescription>
          </Alert>
        )}
        <form onSubmit={submit}>
          <FieldGroup>
            <Field>
              <FieldLabel>Speaker</FieldLabel>
              <Input value={speaker} onChange={(event) => setSpeaker(event.target.value)} placeholder="Speaker" disabled={ended || busy} />
            </Field>
            <Field>
              <FieldLabel>Transcript text</FieldLabel>
              <Textarea value={text} onChange={(event) => setText(event.target.value)} placeholder={ended ? 'Meeting ended' : 'Add transcript text'} disabled={ended || busy} />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={ended || busy || !text.trim()}>Add transcript</Button>
              <Button type="button" variant="outline" disabled={ended || busy} onClick={() => { setSpeaker('Team'); setText(sampleTranscript); }}>Use sample transcript</Button>
            </div>
          </FieldGroup>
        </form>
        <div className="mt-4 flex max-h-[32rem] flex-col gap-3 overflow-auto">
          {segments.length === 0 && (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>No transcript yet</EmptyTitle>
                <EmptyDescription>Add transcript text to build meeting memory.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          {segments.map((segment) => (
            <article className="grid gap-1 rounded-lg border p-3" key={segment.id}>
              <strong>{segment.speaker || 'Unknown speaker'}</strong>
              <p>{segment.text}</p>
              <small className="text-muted-foreground">{new Date(segment.created_at).toLocaleString()}</small>
            </article>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
