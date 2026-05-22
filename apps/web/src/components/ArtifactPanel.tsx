import { useMemo, useState } from 'react';
import { ClipboardCopyIcon, Download01Icon, FileDownloadIcon, FramerIcon, MultiplicationSignCircleIcon, Presentation01Icon, Rocket01Icon, TextIcon, WorkflowSquare03Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type { GeneratedArtifact, Meeting } from '../api';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const kinds: GeneratedArtifact['kind'][] = ['mermaid', 'chart', 'pptx', 'canvas'];

const kindIcons: Record<GeneratedArtifact['kind'], typeof WorkflowSquare03Icon> = {
  mermaid: WorkflowSquare03Icon,
  chart: Presentation01Icon,
  pptx: Presentation01Icon,
  canvas: FramerIcon,
};

const kindLabels: Record<GeneratedArtifact['kind'], string> = {
  mermaid: 'Mermaid diagram',
  chart: 'Chart JSON',
  pptx: 'PPTX outline',
  canvas: 'Khanect Canvas scene',
};

const kindGuidance: Record<GeneratedArtifact['kind'], string> = {
  mermaid: 'Preview renders source text. Copy into Mermaid Live Editor or docs that support Mermaid.',
  chart: 'Preview renders JSON. Copy it into chart tooling or download JSON for handoff.',
  pptx: 'Preview renders slide outline JSON. Download the PPTX when server generation finishes.',
  canvas: 'Creates an editable Khanect Canvas scene from bounded meeting context.',
};

type Props = {
  meeting: Meeting;
  artifacts: GeneratedArtifact[];
  onRequest: (kind: GeneratedArtifact['kind'], title: string) => Promise<void>;
  onOpenCanvasScene?: (sceneId: string) => void;
  onAttachCanvasScene?: (artifactId: string) => Promise<void>;
  onOpenArtifactInCanvas?: (artifactId: string) => Promise<void>;
  busy?: boolean;
};

function hasContent(artifact: GeneratedArtifact): boolean {
  return Object.keys(artifact.content_json ?? {}).length > 0;
}

function previewText(artifact: GeneratedArtifact): string {
  if (!hasContent(artifact)) return '';
  if (artifact.kind === 'mermaid' && typeof artifact.content_json.diagram === 'string') {
    return artifact.content_json.diagram;
  }
  return JSON.stringify(artifact.content_json, null, 2);
}

function downloadName(artifact: GeneratedArtifact): string {
  const safeTitle = artifact.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'artifact';
  const extension = artifact.kind === 'mermaid' ? 'mmd' : 'json';
  return `${safeTitle}.${extension}`;
}

function statusCopy(status: string): string {
  if (status === 'queued') return 'Queued for async canvas/artifact worker.';
  if (status === 'processing') return 'Processing in async worker.';
  if (status === 'ready') return 'Ready.';
  if (status === 'failed') return 'Failed. Error is preserved below.';
  return status;
}

async function copyWithFallback(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand('copy');
  document.body.removeChild(textarea);
  if (!copied) throw new Error('Clipboard unavailable');
}

function downloadArtifact(artifact: GeneratedArtifact): void {
  const text = previewText(artifact);
  if (!text) return;
  const blob = new Blob([text], { type: artifact.kind === 'mermaid' ? 'text/plain' : 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = downloadName(artifact);
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function ArtifactPreview({ artifact, onOpenCanvasScene, onAttachCanvasScene, onOpenArtifactInCanvas }: { artifact: GeneratedArtifact; onOpenCanvasScene?: (sceneId: string) => void; onAttachCanvasScene?: (artifactId: string) => Promise<void>; onOpenArtifactInCanvas?: (artifactId: string) => Promise<void> }) {
  const [copyStatus, setCopyStatus] = useState('');
  const text = useMemo(() => previewText(artifact), [artifact]);
  const canUseContent = artifact.status === 'ready' && Boolean(text);
  const canOpenCanvasScene = artifact.kind === 'canvas' && artifact.status === 'ready' && Boolean(artifact.canvas_scene) && Boolean(onOpenCanvasScene);

  async function copyPreview() {
    if (!text) return;
    try {
      await copyWithFallback(text);
      setCopyStatus('Copied preview to clipboard.');
    } catch (err) {
      setCopyStatus(`Copy unavailable: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground">{kindGuidance[artifact.kind]}</p>
      {artifact.has_file && artifact.download_url ? (
        <Button variant="outline" type="button" onClick={() => { window.location.href = artifact.download_url || ''; }}>
          <HugeiconsIcon icon={FileDownloadIcon} data-icon="inline-start" />
          Download PPTX
        </Button>
      ) : (
        <p className="text-muted-foreground">{artifact.kind === 'pptx' ? 'PPTX download will appear when the file is ready.' : 'No binary download is available for this artifact yet.'}</p>
      )}
      {artifact.kind === 'mermaid' && onOpenArtifactInCanvas ? (
        <Button variant="default" type="button" onClick={() => void onOpenArtifactInCanvas(artifact.id)} disabled={!canUseContent}>
          <HugeiconsIcon icon={WorkflowSquare03Icon} size={16} /> Open in Khanect Canvas
        </Button>
      ) : null}
      {canOpenCanvasScene ? (
        <Button variant="default" type="button" onClick={() => onOpenCanvasScene?.(artifact.canvas_scene || "")}>
          <HugeiconsIcon icon={WorkflowSquare03Icon} size={16} /> Open completed canvas
        </Button>
      ) : artifact.canvas_scene ? (
        <Button variant="outline" type="button" onClick={() => onOpenCanvasScene?.(artifact.canvas_scene || "")} disabled={!onOpenCanvasScene || artifact.status !== 'ready'}>
          <HugeiconsIcon icon={WorkflowSquare03Icon} size={16} /> Open attached canvas scene
        </Button>
      ) : onAttachCanvasScene && artifact.status !== 'failed' ? (
        <Button variant="outline" type="button" onClick={() => void onAttachCanvasScene(artifact.id)}>
          <HugeiconsIcon icon={WorkflowSquare03Icon} size={16} /> Attach current canvas scene
        </Button>
      ) : artifact.status === 'failed' ? (
        <p className="text-destructive">Canvas scene unavailable because artifact generation failed.</p>
      ) : (
        <p className="text-muted-foreground">Canvas scene not attached yet. Open the meeting canvas to save a scene before artifact linking.</p>
      )}
      {canUseContent ? (
        <>
          <Collapsible defaultOpen className="rounded-lg border">
            <CollapsibleTrigger className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left">
              <h3>Preview</h3>
              <Badge variant="outline">{artifact.kind === 'mermaid' ? 'Text' : 'JSON'}</Badge>
            </CollapsibleTrigger>
            <CollapsibleContent className="border-t p-3">
              <pre aria-label={`${artifact.title} preview`}>{text}</pre>
            </CollapsibleContent>
          </Collapsible>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" type="button" onClick={copyPreview}>
              <HugeiconsIcon icon={ClipboardCopyIcon} data-icon="inline-start" />
              Copy preview
            </Button>
            <Button variant="outline" type="button" onClick={() => downloadArtifact(artifact)}>
              <HugeiconsIcon icon={Download01Icon} data-icon="inline-start" />
              Download preview
            </Button>
          </div>
          {copyStatus && <p className="text-muted-foreground" role="status">{copyStatus}</p>}
        </>
      ) : (
        <p className="text-muted-foreground">Preview unavailable: generated content is not ready or was not returned.</p>
      )}
    </div>
  );
}

export function ArtifactPanel({ meeting, artifacts, onRequest, onOpenCanvasScene, onAttachCanvasScene, onOpenArtifactInCanvas, busy = false }: Props) {
  const [kind, setKind] = useState<GeneratedArtifact['kind']>('chart');
  const [title, setTitle] = useState('');

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <HugeiconsIcon icon={Presentation01Icon} data-icon="inline-start" />
          Artifacts
        </CardTitle>
        <CardDescription>Generate beta artifacts from meeting data.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          await onRequest(kind, title.trim() || `${meeting.title} ${kind}`);
          setTitle('');
        }}>
          <FieldGroup>
            <Field>
              <FieldLabel><span className="inline-flex items-center gap-1.5"><HugeiconsIcon icon={Presentation01Icon} size={14} /> Artifact type</span></FieldLabel>
              <Select value={kind} onValueChange={(value) => setKind(value as GeneratedArtifact['kind'])} disabled={busy}>
                <SelectTrigger className="w-full" aria-label="Artifact type">
                  <SelectValue placeholder="Artifact type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {kinds.map((item) => <SelectItem key={item} value={item}><HugeiconsIcon icon={kindIcons[item]} size={16} /> {kindLabels[item]}</SelectItem>)}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <FieldDescription>{kindGuidance[kind]}</FieldDescription>
            </Field>
            <Field>
              <FieldLabel><span className="inline-flex items-center gap-1.5"><HugeiconsIcon icon={TextIcon} size={14} /> Title</span></FieldLabel>
              <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Artifact title" disabled={busy} />
            </Field>
            <Button type="submit" disabled={busy}><HugeiconsIcon icon={Rocket01Icon} size={16} /> Request</Button>
          </FieldGroup>
        </form>
        {artifacts.length === 0 && (
          <Empty>
            <EmptyMedia variant="icon"><HugeiconsIcon icon={Presentation01Icon} size={24} /></EmptyMedia>
            <EmptyHeader>
              <EmptyTitle>No artifacts yet</EmptyTitle>
              <EmptyDescription>Request one to generate a previewable artifact asynchronously.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {artifacts.map((artifact) => (
          <article className="mt-3 grid gap-3 rounded-lg border p-3 md:grid-cols-[minmax(0,1fr)_auto]" key={artifact.id}>
            <div>
              <strong>{artifact.title}</strong>
              <p>{kindLabels[artifact.kind]}</p>
              <p className="text-muted-foreground" aria-label={`${artifact.title} artifact state`}>{statusCopy(artifact.status)}</p>
              {artifact.status === 'failed' ? (
                <Alert variant="destructive" aria-label={`${artifact.title} failed`}>
                  <HugeiconsIcon icon={MultiplicationSignCircleIcon} size={16} className="shrink-0" />
                  <AlertTitle>Artifact failed</AlertTitle>
                  <AlertDescription>{artifact.error_message || 'Worker failed before returning generated content.'}</AlertDescription>
                </Alert>
              ) : null}
              <ArtifactPreview artifact={artifact} onOpenCanvasScene={onOpenCanvasScene} onAttachCanvasScene={onAttachCanvasScene} onOpenArtifactInCanvas={onOpenArtifactInCanvas} />
            </div>
            <Badge data-status={artifact.status}>{artifact.status}</Badge>
          </article>
        ))}
      </CardContent>
    </Card>
  );
}
