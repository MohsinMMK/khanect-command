import { FormEvent, useEffect, useRef, useState } from 'react';
import { AiMicIcon, DocumentAttachmentIcon, File02Icon, MicOff01Icon, NoteAddIcon, RecordIcon, Square01Icon, UserIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type { Meeting, TranscriptSegment } from '../api';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Progress, ProgressLabel } from '@/components/ui/progress';
import { Switch } from '@/components/ui/switch';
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
  const [audioCaptureEnabled, setAudioCaptureEnabled] = useState(false);
  const [recordingStatus, setRecordingStatus] = useState<'idle' | 'recording' | 'stopping' | 'unsupported'>(
    typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia ? 'unsupported' : 'idle',
  );
  const [audioMessage, setAudioMessage] = useState('');
  const [highlightedSegmentId, setHighlightedSegmentId] = useState<string | null>(null);
  const segmentRefs = useRef<Record<string, HTMLElement | null>>({});
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const startedAtRef = useRef(0);
  const mountedRef = useRef(true);
  const ended = meeting.status === 'ended';
  const audioDisabled = !onAudioChunk || ended || busy || recordingStatus === 'unsupported';
  const audioStatusLabel =
    recordingStatus === 'unsupported' ? 'Unavailable' :
    recordingStatus === 'recording' ? 'Recording' :
    recordingStatus === 'stopping' ? 'Stopping' :
    audioCaptureEnabled ? 'Ready' : 'Manual mode';
  const audioProgress = recordingStatus === 'recording' ? 100 : audioCaptureEnabled ? 30 : 0;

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

  useEffect(() => {
    let target: { meetingId?: string; segmentId?: string } | null = null;
    try {
      const rawTarget = window.sessionStorage.getItem('khanect.transcriptEvidenceTarget');
      target = rawTarget ? JSON.parse(rawTarget) : null;
    } catch {
      target = null;
    }
    if (!target?.segmentId || (target.meetingId && target.meetingId !== meeting.id)) return;
    if (!segments.some((segment) => segment.id === target.segmentId)) return;

    setHighlightedSegmentId(target.segmentId);
    window.setTimeout(() => segmentRefs.current[target.segmentId!]?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 0);
    try {
      window.sessionStorage.removeItem('khanect.transcriptEvidenceTarget');
    } catch {
      // Ignore storage failures; visual highlight already applied.
    }
  }, [meeting.id, segments]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim() || ended || busy) return;
    await onSubmit(speaker.trim(), text.trim());
    setText('');
  }

  function setCaptureEnabled(checked: boolean) {
    setAudioCaptureEnabled(checked);
    if (!checked && recordingStatus === 'recording') {
      stopRecording();
    }
  }

  async function startRecording() {
    if (!audioCaptureEnabled || !onAudioChunk || ended || busy || recordingStatus !== 'idle') return;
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
        <CardTitle><span className="inline-flex items-center gap-2"><HugeiconsIcon icon={File02Icon} size={18} /> Transcript timeline</span></CardTitle>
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
              <div className="flex flex-wrap items-start justify-between gap-3">
                <FieldContent>
                  <FieldLabel className="items-center">
                    <HugeiconsIcon icon={AiMicIcon} data-icon="inline-start" />
                    Microphone capture
                  </FieldLabel>
                  <FieldDescription>
                    Bounded 10 second browser chunks upload for async STT. Manual transcript entry remains available.
                  </FieldDescription>
                </FieldContent>
                <div className="flex items-center gap-2">
                  <Badge variant={recordingStatus === 'recording' ? 'default' : 'outline'}>{audioStatusLabel}</Badge>
                  <Switch
                    aria-label="Enable microphone capture"
                    checked={audioCaptureEnabled}
                    disabled={audioDisabled}
                    onCheckedChange={setCaptureEnabled}
                    size="sm"
                  />
                </div>
              </div>
              <Progress value={audioProgress} aria-label="Audio capture readiness">
                <ProgressLabel>Capture window</ProgressLabel>
                <span className="ml-auto text-muted-foreground text-sm tabular-nums">{recordingStatus === 'recording' ? '10 sec chunks' : audioCaptureEnabled ? 'armed' : 'off'}</span>
              </Progress>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" disabled={!audioCaptureEnabled || !onAudioChunk || ended || busy || recordingStatus !== 'idle'} onClick={startRecording}>
                  <HugeiconsIcon icon={RecordIcon} data-icon="inline-start" />
                  Start recording
                </Button>
                <Button type="button" variant="outline" disabled={recordingStatus !== 'recording'} onClick={stopRecording}>
                  <HugeiconsIcon icon={Square01Icon} data-icon="inline-start" />
                  Stop recording
                </Button>
              </div>
              <p className="text-muted-foreground" role="status">
                {recordingStatus === 'unsupported' ? (
                  <>
                    <HugeiconsIcon icon={MicOff01Icon} data-icon="inline-start" /> Browser recording is unavailable here. Manual transcript entry remains available.
                  </>
                ) : audioMessage || 'Enable capture when you want the browser to request microphone access.'}
              </p>
            </Field>
            <Field>
              <FieldLabel className="items-center"><span className="inline-flex items-center gap-1.5"><HugeiconsIcon icon={UserIcon} size={14} /> Speaker</span></FieldLabel>
              <Input value={speaker} onChange={(event) => setSpeaker(event.target.value)} placeholder="Speaker" disabled={ended || busy} />
            </Field>
            <Field>
              <FieldLabel><span className="inline-flex items-center gap-1.5"><HugeiconsIcon icon={File02Icon} size={14} /> Transcript text</span></FieldLabel>
              <Textarea value={text} onChange={(event) => setText(event.target.value)} placeholder={ended ? 'Meeting ended' : 'Add transcript text'} disabled={ended || busy} />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={ended || busy || !text.trim()}><HugeiconsIcon icon={NoteAddIcon} size={16} /> Add transcript</Button>
              <Button type="button" variant="outline" disabled={ended || busy} onClick={() => { setSpeaker('Team'); setText(sampleTranscript); }}><HugeiconsIcon icon={DocumentAttachmentIcon} size={16} /> Use sample transcript</Button>
            </div>
          </FieldGroup>
        </form>
        <div className="mt-4 flex max-h-[32rem] flex-col gap-3 overflow-auto">
          {segments.length === 0 && (
            <Empty>
              <EmptyMedia variant="icon"><HugeiconsIcon icon={NoteAddIcon} size={24} /></EmptyMedia>
              <EmptyHeader>
                <EmptyTitle>No transcript yet</EmptyTitle>
                <EmptyDescription>Add transcript text to build meeting memory.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          {segments.map((segment) => (
            <article
              className={`grid gap-1 rounded-lg border p-3 ${highlightedSegmentId === segment.id ? 'border-amber-400 bg-amber-50 shadow-sm' : ''}`}
              key={segment.id}
              ref={(node) => { segmentRefs.current[segment.id] = node; }}
              data-transcript-segment-id={segment.id}
              aria-label={highlightedSegmentId === segment.id ? 'Highlighted transcript evidence source' : undefined}
            >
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
