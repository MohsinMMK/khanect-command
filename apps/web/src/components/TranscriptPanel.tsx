import { FormEvent, useEffect, useRef, useState } from 'react';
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
  onAudioChunk?: (chunk: Blob, timing: { start_ms: number; end_ms: number }) => Promise<void>;
  busy?: boolean;
};

const sampleTranscript = `Alex: Today we need to decide if Khanect Command is ready for beta users.
Priya: Main blocker is user onboarding. People need clearer steps after login.
Alex: Decision: ship guided dashboard, meeting workbench, and settings split before wider beta.
Maya: Action item for Alex: prepare a two-minute product walkthrough by Friday.
Priya: Action item for Maya: verify OpenAI BYOK summary flow and local fallback.
Alex: Open question: should we add calendar import before or after first beta cohort?`;

export function TranscriptPanel({ meeting, segments, onSubmit, onAudioChunk, busy = false }: Props) {
  const [speaker, setSpeaker] = useState('');
  const [text, setText] = useState('');
  const [recordingStatus, setRecordingStatus] = useState<'idle' | 'recording' | 'stopping' | 'unsupported'>(
    typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia ? 'unsupported' : 'idle',
  );
  const [audioMessage, setAudioMessage] = useState('');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const startedAtRef = useRef(0);
  const mountedRef = useRef(true);
  const ended = meeting.status === 'ended';

  function stopStream(stream: MediaStream | null) {
    stream?.getTracks().forEach((track) => track.stop());
  }

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        recorder.stop();
      }
      stopStream(streamRef.current);
      streamRef.current = null;
      recorderRef.current = null;
    };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim() || ended || busy) return;
    await onSubmit(speaker.trim(), text.trim());
    setText('');
  }

  async function startRecording() {
    if (!onAudioChunk || ended || busy || recordingStatus !== 'idle') return;
    setAudioMessage('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream);
      } catch (err) {
        stopStream(stream);
        throw err;
      }
      streamRef.current = stream;
      recorderRef.current = recorder;
      startedAtRef.current = Date.now();
      recorder.ondataavailable = async (event) => {
        if (!event.data.size) return;
        const elapsed = Date.now() - startedAtRef.current;
        const endMs = Math.max(0, elapsed);
        const startMs = Math.max(0, endMs - 10_000);
        try {
          await onAudioChunk(event.data, { start_ms: startMs, end_ms: endMs });
          if (mountedRef.current) setAudioMessage('Audio chunk uploaded for transcription.');
        } catch (err) {
          if (mountedRef.current) setAudioMessage(`Audio upload failed: ${err instanceof Error ? err.message : String(err)}`);
        }
      };
      recorder.onstop = () => {
        stopStream(stream);
        streamRef.current = null;
        recorderRef.current = null;
        if (mountedRef.current) setRecordingStatus('idle');
      };
      recorder.start(10_000);
      setRecordingStatus('recording');
      setAudioMessage('Recording microphone in 10 second chunks.');
    } catch (err) {
      if (mountedRef.current) {
        setRecordingStatus('idle');
        setAudioMessage(`Microphone unavailable: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  function stopRecording() {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;
    setRecordingStatus('stopping');
    recorder.stop();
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
              <FieldLabel>Microphone capture</FieldLabel>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" disabled={!onAudioChunk || ended || busy || recordingStatus !== 'idle'} onClick={startRecording}>Start recording</Button>
                <Button type="button" variant="outline" disabled={recordingStatus !== 'recording'} onClick={stopRecording}>Stop recording</Button>
              </div>
              <p className="text-muted-foreground" role="status">{recordingStatus === 'unsupported' ? 'Browser recording is unavailable here. Manual transcript entry remains available.' : audioMessage || 'Audio uploads bounded chunks for async STT; manual transcript entry remains available.'}</p>
            </Field>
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
