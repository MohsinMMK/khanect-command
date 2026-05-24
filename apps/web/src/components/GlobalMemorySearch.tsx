import { type FormEvent, useMemo, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { AiSearch02Icon, CheckmarkCircle02Icon, FolderSearchIcon, LinkSquare02Icon, SearchRemoveIcon } from '@hugeicons/core-free-icons';
import { completeActionItem, searchWorkspaceMemory, type WorkspaceSearchActionItemMetadata, type WorkspaceSearchResult } from '../api';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

export type GlobalMemorySearchProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceReady: boolean;
  selectedMeetingId?: string;
  onOpenMeeting: (meetingId: string) => void;
  onCurrentMeetingActionItemCompleted?: (meetingId: string, actionItemId: string) => void;
};

function sourceLabel(sourceType: WorkspaceSearchResult['source_type']): string {
  if (sourceType === 'uploaded_context') return 'Brief';
  if (sourceType === 'transcript_segment') return 'Transcript';
  if (sourceType === 'decision') return 'Decision';
  return 'Action';
}

function resultNotes(result: WorkspaceSearchResult): string {
  return result.source_type === 'action_item' ? String((result.metadata as WorkspaceSearchActionItemMetadata).completion_notes ?? '') : '';
}

function resultStatus(result: WorkspaceSearchResult): string {
  return 'status' in result.metadata ? String(result.metadata.status ?? '') : '';
}

function resultKey(result: WorkspaceSearchResult): string {
  return result.source_id || result.id;
}

function meetingGroupLabel(result: WorkspaceSearchResult): string {
  return result.meeting_title || 'Workspace briefs';
}

export function GlobalMemorySearch({ open, onOpenChange, workspaceReady, selectedMeetingId, onOpenMeeting, onCurrentMeetingActionItemCompleted }: GlobalMemorySearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<WorkspaceSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);
  const [notesByResult, setNotesByResult] = useState<Record<string, string>>({});
  const [submittingResultId, setSubmittingResultId] = useState('');

  const groupedResults = useMemo(() => {
    const groups = new Map<string, Map<string, WorkspaceSearchResult[]>>();
    for (const result of results) {
      const meetingGroup = meetingGroupLabel(result);
      if (!groups.has(meetingGroup)) groups.set(meetingGroup, new Map());
      const sourceGroup = sourceLabel(result.source_type);
      const sourceGroups = groups.get(meetingGroup)!;
      if (!sourceGroups.has(sourceGroup)) sourceGroups.set(sourceGroup, []);
      sourceGroups.get(sourceGroup)!.push(result);
    }
    return [...groups.entries()].map(([meetingGroup, sourceGroups]) => ({
      meetingGroup,
      sourceGroups: [...sourceGroups.entries()].map(([sourceGroup, entries]) => ({ sourceGroup, entries })),
    }));
  }, [results]);

  async function submitSearch(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setSearched(false);
      setError('');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const response = await searchWorkspaceMemory({ q: trimmed, limit: 10 });
      setResults(response.results);
      setSearched(true);
    } catch (err) {
      setError(String(err));
      setResults([]);
      setSearched(true);
    } finally {
      setLoading(false);
    }
  }

  async function submitComplete(result: WorkspaceSearchResult) {
    if (!result.source_id) return;
    const key = resultKey(result);
    setSubmittingResultId(key);
    setError('');
    try {
      const item = await completeActionItem(result.source_id, {
        status: 'done',
        completion_notes: notesByResult[key] ?? resultNotes(result),
      });
      setNotesByResult((current) => ({ ...current, [key]: item.metadata.completion_notes ?? '' }));
      setResults((current) => current.map((entry) => (
        resultKey(entry) === key
          ? {
              ...entry,
              metadata: { ...entry.metadata, status: item.status, completion_notes: item.metadata.completion_notes ?? '' },
              title: item.title,
              meeting_id: item.meeting,
              source_id: item.id,
              snippet: item.description || entry.snippet,
            }
          : entry
      )));
      if (result.meeting_id && selectedMeetingId && result.meeting_id === selectedMeetingId) {
        onCurrentMeetingActionItemCompleted?.(result.meeting_id, item.id);
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setSubmittingResultId('');
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><HugeiconsIcon icon={FolderSearchIcon} size={18} /> Workspace memory search</DialogTitle>
          <DialogDescription>Search across active workspace memory. Current meeting tab still searches current snapshot only.</DialogDescription>
        </DialogHeader>

        {!workspaceReady ? (
          <Alert>
            <HugeiconsIcon icon={FolderSearchIcon} size={16} />
            <AlertTitle>Create or select workspace first</AlertTitle>
            <AlertDescription>Workspace-wide search stays locked until team space is ready.</AlertDescription>
          </Alert>
        ) : (
          <>
            <form className="flex gap-2" onSubmit={submitSearch}>
              <div className="relative flex-1">
                <HugeiconsIcon icon={AiSearch02Icon} className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
                <Input aria-label="Search workspace memory" className="pl-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search across meetings, actions, decisions, and briefs..." />
              </div>
              <Button type="submit" disabled={loading || !query.trim()}>{loading ? 'Searching…' : 'Search'}</Button>
            </form>

            {error && (
              <Alert className="mt-4">
                <HugeiconsIcon icon={SearchRemoveIcon} size={16} />
                <AlertTitle>Search failed</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="mt-4 flex max-h-[28rem] flex-col gap-3 overflow-auto">
              {!searched && !loading && !error && (
                <Empty>
                  <EmptyMedia variant="icon"><HugeiconsIcon icon={FolderSearchIcon} size={24} /></EmptyMedia>
                  <EmptyHeader>
                    <EmptyTitle>Search workspace memory</EmptyTitle>
                    <EmptyDescription>Enter search text to scan indexed memory across meetings in active workspace.</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              )}

              {searched && !loading && results.length === 0 && !error && (
                <Empty>
                  <EmptyMedia variant="icon"><HugeiconsIcon icon={SearchRemoveIcon} size={24} /></EmptyMedia>
                  <EmptyHeader>
                    <EmptyTitle>No matches</EmptyTitle>
                    <EmptyDescription>No workspace memory matches. Try another term.</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              )}

              {groupedResults.map(({ meetingGroup, sourceGroups }) => (
                <section className="grid gap-3" key={meetingGroup}>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{meetingGroup}</Badge>
                  </div>
                  {sourceGroups.map(({ sourceGroup, entries }) => (
                    <div className="grid gap-3" key={`${meetingGroup}-${sourceGroup}`}>
                      <p className="text-sm font-medium text-muted-foreground">{sourceGroup}</p>
                      {entries.map((result) => {
                        const key = resultKey(result);
                        const currentNotes = notesByResult[key] ?? resultNotes(result);
                        const status = resultStatus(result);
                        const isActionItem = result.source_type === 'action_item';
                        return (
                          <article className="grid gap-3 rounded-lg border p-3" key={result.id}>
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="outline">{sourceLabel(result.source_type)}</Badge>
                              <Badge variant="outline">{result.method}</Badge>
                              {status && <Badge data-status={status}>{status}</Badge>}
                            </div>
                            <div className="grid gap-1">
                              <strong>{result.title}</strong>
                              <p className="text-sm text-muted-foreground">{result.snippet}</p>
                              <p className="text-xs text-muted-foreground">{result.explain.reason}</p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {result.meeting_id && (
                                <Button type="button" variant="outline" size="sm" onClick={() => onOpenMeeting(result.meeting_id!)}>
                                  <HugeiconsIcon icon={LinkSquare02Icon} size={16} /> Open meeting
                                </Button>
                              )}
                              {isActionItem && (
                                <Button type="button" size="sm" disabled={submittingResultId === key || status === 'done'} onClick={() => void submitComplete(result)}>
                                  <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} /> {status === 'done' ? 'Completed' : submittingResultId === key ? 'Saving…' : 'Complete'}
                                </Button>
                              )}
                            </div>
                            {isActionItem && (
                              <div className="grid gap-2">
                                <Textarea
                                  aria-label={`Completion notes for ${result.title}`}
                                  placeholder="Optional completion notes"
                                  value={currentNotes}
                                  onChange={(event) => setNotesByResult((current) => ({ ...current, [key]: event.target.value }))}
                                />
                                {currentNotes && <p className="text-xs text-muted-foreground">Saved notes: {currentNotes}</p>}
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  ))}
                </section>
              ))}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
