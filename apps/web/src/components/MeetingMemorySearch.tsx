import { useMemo, useState } from 'react';
import { AiSearch02Icon, ChevronsDownUpIcon, FolderSearchIcon, SearchRemoveIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type { ActionItem, GeneratedArtifact, MeetingCommand, MeetingDecision, MeetingSummary, ResearchResult, ResearchTask, TranscriptSegment, UploadedContext } from '../api';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Input } from '@/components/ui/input';

export type MeetingMemorySearchProps = {
  segments: TranscriptSegment[];
  decisions: MeetingDecision[];
  actionItems: ActionItem[];
  summary: MeetingSummary | null;
  artifacts: GeneratedArtifact[];
  commands?: MeetingCommand[];
  contextUploads?: UploadedContext[];
  researchTasks?: ResearchTask[];
  researchResults?: ResearchResult[];
};

type SearchResult = {
  id: string;
  type: string;
  title: string;
  snippet: string;
  status?: string;
  haystack: string;
};

function stringifyContent(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(stringifyContent).filter(Boolean).join(' ');
  if (typeof value === 'object') return Object.values(value as Record<string, unknown>).map(stringifyContent).filter(Boolean).join(' ');
  return '';
}

function compactText(parts: Array<string | null | undefined>): string {
  return parts.map((part) => part?.trim()).filter(Boolean).join(' · ');
}

function buildSnippet(text: string, query: string): string {
  const normalizedText = text.trim().replace(/\s+/g, ' ');
  if (!normalizedText) return 'No details captured.';
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return normalizedText.slice(0, 180);

  const index = normalizedText.toLowerCase().indexOf(normalizedQuery);
  if (index === -1) return normalizedText.slice(0, 180);
  const start = Math.max(0, index - 55);
  const end = Math.min(normalizedText.length, index + normalizedQuery.length + 95);
  return `${start > 0 ? '…' : ''}${normalizedText.slice(start, end)}${end < normalizedText.length ? '…' : ''}`;
}

function resultMatches(result: SearchResult, query: string): boolean {
  return result.haystack.toLowerCase().includes(query.toLowerCase());
}

export function MeetingMemorySearch({ segments, decisions, actionItems, summary, artifacts, commands = [], contextUploads = [], researchTasks = [], researchResults = [] }: MeetingMemorySearchProps) {
  const [query, setQuery] = useState('');
  const coverageItems = [
    { label: 'Transcript', value: segments.length },
    { label: 'Briefs', value: contextUploads.length },
    { label: 'Decisions', value: decisions.length },
    { label: 'Actions', value: actionItems.length },
    { label: 'Research', value: researchTasks.length + researchResults.length },
    { label: 'Artifacts', value: artifacts.length },
  ];
  const results = useMemo<SearchResult[]>(() => {
    const items: SearchResult[] = [];

    for (const segment of segments) {
      const title = compactText([segment.speaker || 'Unknown speaker', new Date(segment.created_at).toLocaleString()]);
      const haystack = compactText([title, segment.text, segment.source]);
      items.push({ id: `segment-${segment.id}`, type: 'Transcript', title, snippet: segment.text, haystack });
    }

    for (const decision of decisions) {
      const haystack = compactText([decision.title, decision.description, decision.status, decision.decided_by, decision.source, stringifyContent(decision.metadata)]);
      items.push({ id: `decision-${decision.id}`, type: 'Decision', title: decision.title || 'Decision', snippet: compactText([decision.description, decision.decided_by && `By ${decision.decided_by}`]), status: decision.status, haystack });
    }

    for (const actionItem of actionItems) {
      const haystack = compactText([actionItem.title, actionItem.description, actionItem.status, actionItem.owner_label, actionItem.source, stringifyContent(actionItem.metadata)]);
      items.push({ id: `action-${actionItem.id}`, type: 'Action', title: actionItem.title || 'Action item', snippet: compactText([actionItem.description, actionItem.owner_label && `Owner ${actionItem.owner_label}`, actionItem.due_at && `Due ${new Date(actionItem.due_at).toLocaleString()}`]), status: actionItem.status, haystack });
    }

    if (summary) {
      const summaryText = compactText([summary.summary_text, ...summary.key_points, ...summary.open_questions, summary.status, summary.model_name]);
      items.push({ id: `summary-${summary.id}`, type: 'Summary', title: `Summary revision ${summary.revision}`, snippet: summaryText, status: summary.status, haystack: summaryText });
    }

    for (const artifact of artifacts) {
      const contentText = stringifyContent(artifact.content_json);
      const haystack = compactText([artifact.title, artifact.kind, artifact.status, contentText, artifact.error_message, artifact.file_path]);
      items.push({ id: `artifact-${artifact.id}`, type: 'Artifact', title: artifact.title || artifact.kind, snippet: compactText([artifact.kind, contentText, artifact.error_message]), status: artifact.status, haystack });
    }

    for (const command of commands) {
      const resultText = compactText([command.result_text, stringifyContent(command.result), command.error_message]);
      const haystack = compactText([command.command_text, command.command_type, command.status, resultText]);
      items.push({ id: `command-${command.id}`, type: 'Command', title: command.command_text || command.command_type, snippet: resultText || command.status, status: command.status, haystack });
    }

    for (const upload of contextUploads) {
      const haystack = compactText([upload.name, upload.mime_type, upload.status, upload.brief_status, upload.pre_meeting_brief, upload.content]);
      items.push({ id: `context-${upload.id}`, type: 'Brief', title: upload.name || 'Pre-meeting brief', snippet: upload.pre_meeting_brief || upload.content, status: upload.brief_status, haystack });
    }

    for (const task of researchTasks) {
      const haystack = compactText([task.query, task.trigger_source, task.status, task.summary, task.error_message, stringifyContent(task.metadata)]);
      items.push({ id: `research-task-${task.id}`, type: 'Research', title: task.query || 'Research task', snippet: task.summary || task.error_message || task.status, status: task.status, haystack });
    }

    for (const result of researchResults) {
      const haystack = compactText([result.title, result.url, result.snippet, result.source, result.published_at, stringifyContent(result.metadata)]);
      items.push({ id: `research-result-${result.id}`, type: 'Source', title: result.title || result.url, snippet: compactText([result.source, result.snippet, result.url]), haystack });
    }

    const trimmedQuery = query.trim();
    if (!trimmedQuery) return [];
    return items.filter((item) => resultMatches(item, trimmedQuery));
  }, [actionItems, artifacts, commands, contextUploads, decisions, query, researchResults, researchTasks, segments, summary]);

  const trimmedQuery = query.trim();

  return (
    <Card aria-labelledby="memory-search-title">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardDescription>Current snapshot only</CardDescription>
          <CardTitle>
            <h2 id="memory-search-title" className="flex items-center gap-2">
              <HugeiconsIcon icon={FolderSearchIcon} data-icon="inline-start" />
              Meeting memory search
            </h2>
          </CardTitle>
          <CardDescription>Frontend-only search across loaded transcript, briefs, decisions, actions, summary, artifacts, commands, and research.</CardDescription>
        </div>
        <Badge>{results.length} matches</Badge>
      </CardHeader>
      <CardContent>
        <Collapsible className="mb-4 rounded-lg border">
          <CollapsibleTrigger className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm font-medium">
            <span className="flex items-center gap-2">
              <HugeiconsIcon icon={ChevronsDownUpIcon} data-icon="inline-start" />
              Snapshot coverage
            </span>
            <Badge variant="outline">{coverageItems.reduce((total, item) => total + item.value, 0)} loaded</Badge>
          </CollapsibleTrigger>
          <CollapsibleContent className="border-t px-3 py-3">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {coverageItems.map((item) => (
                <div className="flex items-center justify-between gap-3 rounded-md bg-muted px-3 py-2" key={item.label}>
                  <span className="text-muted-foreground text-sm">{item.label}</span>
                  <Badge variant="secondary">{item.value}</Badge>
                </div>
              ))}
            </div>
          </CollapsibleContent>
        </Collapsible>
        <div className="relative">
          <HugeiconsIcon icon={AiSearch02Icon} className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
          <Input className="pl-9" aria-label="Search current meeting snapshot" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search decisions, actions, transcript, artifacts..." />
        </div>
        <div className="mt-4 flex max-h-96 flex-col gap-3 overflow-auto" aria-live="polite">
          {!trimmedQuery && (
            <Empty>
              <EmptyMedia variant="icon"><HugeiconsIcon icon={FolderSearchIcon} size={24} /></EmptyMedia>
              <EmptyHeader>
                <EmptyTitle>Search meeting memory</EmptyTitle>
                <EmptyDescription>Enter search text to scan current loaded snapshot.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          {trimmedQuery && results.length === 0 && (
            <Empty>
              <EmptyMedia variant="icon"><HugeiconsIcon icon={SearchRemoveIcon} size={24} /></EmptyMedia>
              <EmptyHeader>
                <EmptyTitle>No matches</EmptyTitle>
                <EmptyDescription>No current snapshot matches. Try another term or resync meeting data.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          {results.map((result) => (
            <article className="grid gap-2 rounded-lg border p-3" key={result.id}>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{result.type}</Badge>
                {result.status && <Badge data-status={result.status}>{result.status}</Badge>}
              </div>
              <strong>{result.title}</strong>
              <p>{buildSnippet(result.snippet || result.haystack, trimmedQuery)}</p>
            </article>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
