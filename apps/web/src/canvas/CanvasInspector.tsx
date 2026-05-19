import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Activity03Icon,
  AiBrain03Icon,
  Database02Icon,
  WorkflowSquare03Icon,
} from "@hugeicons/core-free-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

import { reviewMetadataForElement } from "./reviewWidgets";
import type { CanvasReviewPriority } from "./reviewWidgets";
import type { CanvasEvidenceRef, CanvasMeetingContext, CanvasSaveState, CanvasSelectedElement } from "./canvasTypes";

type InspectorSection = {
  label: string;
  value: string;
  detail: string;
};

function getInspectorSections(meeting: CanvasMeetingContext | undefined, saveState: CanvasSaveState, version?: number, error?: string): InspectorSection[] {
  return [
    {
      label: "Scene",
      value: version ? `Saved scene v${version}` : "No saved scene loaded",
      detail: error || `Scene persistence is ${saveState}. Refresh preserves saved content after sync completes.`,
    },
    {
      label: "Source",
      value: meeting ? meeting.title : "No meeting selected",
      detail: meeting
        ? `Opened from meeting ${meeting.id}. Transcript evidence links arrive in later phases.`
        : "Open Canvas from a meeting to attach meeting context.",
    },
    {
      label: "Export",
      value: "Not queued",
      detail: "PNG, SVG, PPTX, and docs export are deferred to export phases.",
    },
    {
      label: "Status",
      value: meeting?.status ? `Meeting ${meeting.status}` : "Standalone canvas",
      detail: meeting ? "Canvas edits debounce-save to the meeting scene." : "Open Canvas from a meeting to enable durable saves.",
    },
  ];
}

const futureLinks = [
  { label: "Meeting artifacts", icon: WorkflowSquare03Icon },
  { label: "Transcript evidence", icon: Database02Icon },
  { label: "Export jobs", icon: Activity03Icon },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function evidenceRefsForElement(element: CanvasSelectedElement): CanvasEvidenceRef[] {
  const khanect = isRecord(element.customData?.khanect) ? element.customData.khanect : null;
  const refs = khanect && Array.isArray(khanect.evidenceRefs) ? khanect.evidenceRefs : [];
  return refs.filter(isRecord).map((ref) => ({
    type: typeof ref.type === "string" ? ref.type : "unknown",
    id: typeof ref.id === "string" ? ref.id : undefined,
    meetingId: typeof ref.meetingId === "string" ? ref.meetingId : undefined,
    label: typeof ref.label === "string" ? ref.label : undefined,
    snippet: typeof ref.snippet === "string" ? ref.snippet : undefined,
    startMs: typeof ref.startMs === "number" ? ref.startMs : undefined,
    endMs: typeof ref.endMs === "number" ? ref.endMs : undefined,
    createdAt: typeof ref.createdAt === "string" ? ref.createdAt : undefined,
    confidence: typeof ref.confidence === "number" ? ref.confidence : undefined,
    status: typeof ref.status === "string" ? ref.status : undefined,
  }));
}

function isGeneratedElement(element: CanvasSelectedElement): boolean {
  const khanect = isRecord(element.customData?.khanect) ? element.customData.khanect : null;
  return khanect?.source === "canvas_artifact" || khanect?.source === "ai_scene";
}

interface CanvasInspectorProps {
  meeting?: CanvasMeetingContext;
  saveState?: CanvasSaveState;
  version?: number;
  error?: string;
  selectedElements?: CanvasSelectedElement[];
  onOpenEvidence?: (ref: CanvasEvidenceRef) => void;
  onRegenerateSelected?: () => void;
  regenerationMessage?: string;
  onAddComment?: (text: string) => void;
  onAddAnnotation?: (text: string) => void;
  onVotePriority?: (voteDelta: number, priority?: CanvasReviewPriority) => void;
}

export function CanvasInspector({ meeting, saveState = "idle", version, error, selectedElements = [], onOpenEvidence, onRegenerateSelected, regenerationMessage, onAddComment, onAddAnnotation, onVotePriority }: CanvasInspectorProps) {
  const [open, setOpen] = useState(true);
  const [commentText, setCommentText] = useState("Looks good for review");
  const [annotationText, setAnnotationText] = useState("Needs follow-up context");
  const [priority, setPriority] = useState<CanvasReviewPriority>("medium");
  const inspectorSections = getInspectorSections(meeting, saveState, version, error);
  const selectedRefs = selectedElements.flatMap(evidenceRefsForElement);
  const generatedMissingEvidence = selectedElements.some((element) => isGeneratedElement(element) && evidenceRefsForElement(element).length === 0);
  const selectedReview = selectedElements.map(reviewMetadataForElement);
  const totalVotes = selectedReview.reduce((sum, review) => sum + (typeof review.votes === "number" ? review.votes : 0), 0);
  const commentCount = selectedReview.reduce((sum, review) => sum + (Array.isArray(review.comments) ? review.comments.length : 0), 0);
  const annotationCount = selectedReview.reduce((sum, review) => sum + (Array.isArray(review.annotations) ? review.annotations.length : 0), 0);

  return (
    <aside
      className={cn(
        "order-3 hidden border-l border-zinc-800 bg-zinc-950 p-4 transition-[width] duration-200 ease-out lg:flex lg:flex-col lg:gap-4",
        open ? "lg:w-80" : "lg:w-20 lg:px-2",
      )}
      aria-label="Canvas inspector placeholder"
    >
      <Collapsible open={open} onOpenChange={setOpen} className="flex min-h-0 flex-1 flex-col gap-4">
        <div className={cn("flex items-center gap-2", open ? "justify-between" : "justify-center")}>
          {open ? (
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-zinc-500">Inspector</p>
              <h2 className="font-heading text-base font-semibold">Source and status</h2>
            </div>
          ) : (
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500 [writing-mode:vertical-rl]">Inspector</p>
          )}
          <CollapsibleTrigger render={<Button type="button" variant="outline" size="sm" className="border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800" />}>
            {open ? "Collapse" : "Open"}
          </CollapsibleTrigger>
        </div>

        {open ? <Separator className="bg-zinc-800" /> : null}

        <CollapsibleContent className="min-h-0 flex-1 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0">
          <div className="flex h-full flex-col gap-4">
            <Badge variant="outline" className="w-fit border-zinc-700 font-mono text-[10px] text-zinc-300">
              Phase 30 evidence links
            </Badge>

            <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-3" aria-label="Selected evidence inspector section">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-500">Selected object evidence</p>
              <p className="mt-1 text-sm font-medium text-zinc-100">{selectedElements.length ? `${selectedElements.length} selected object${selectedElements.length === 1 ? "" : "s"}` : "No object selected"}</p>
              {selectedElements.length ? (
                <Button type="button" variant="outline" size="sm" className="mt-2 border-zinc-700 bg-zinc-950 text-xs text-zinc-100 hover:bg-zinc-800" onClick={onRegenerateSelected} disabled={!onRegenerateSelected}>
                  Regenerate from linked context
                </Button>
              ) : null}
              {regenerationMessage ? <p className="mt-2 rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-xs leading-5 text-zinc-300" role="status">{regenerationMessage}</p> : null}
              {generatedMissingEvidence ? <p className="mt-2 rounded-lg border border-amber-700 bg-amber-950/40 p-2 text-xs leading-5 text-amber-200" role="status">Generated object has no linked evidence.</p> : null}
              {selectedRefs.length ? (
                <ul className="mt-3 flex flex-col gap-2">
                  {selectedRefs.map((ref, index) => (
                    <li key={`${ref.type}:${ref.id ?? index}`} className="rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-xs text-zinc-300">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="font-mono text-[10px]">{ref.type}</Badge>
                        <span className="font-medium text-zinc-100">{ref.label || ref.id || "Source reference"}</span>
                      </div>
                      {ref.snippet ? <p className="mt-1 leading-5 text-zinc-400">{ref.snippet}</p> : null}
                      {ref.id ? <p className="mt-1 font-mono text-[10px] text-zinc-500">{ref.id}</p> : null}
                      {ref.type === "transcript_segment" && ref.id && onOpenEvidence ? (
                        <Button type="button" variant="outline" size="sm" className="mt-2 h-7 border-zinc-700 bg-zinc-900 px-2 text-[11px] text-zinc-100 hover:bg-zinc-800" onClick={() => onOpenEvidence(ref)}>
                          Open transcript source
                        </Button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : !generatedMissingEvidence ? (
                <p className="mt-2 text-xs leading-5 text-zinc-500">Select generated canvas objects to inspect linked meeting evidence.</p>
              ) : null}
            </section>

            <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-3" aria-label="Selected object review controls">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-500">Review metadata</p>
              <p className="mt-1 text-xs leading-5 text-zinc-500">Comments: {commentCount}. Annotations: {annotationCount}. Votes: {totalVotes}.</p>
              <input className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-100" aria-label="Selected object comment" value={commentText} onChange={(event) => setCommentText(event.target.value)} disabled={!selectedElements.length} />
              <Button type="button" variant="outline" size="sm" className="mt-2 border-zinc-700 bg-zinc-950 text-xs text-zinc-100 hover:bg-zinc-800" onClick={() => onAddComment?.(commentText)} disabled={!selectedElements.length || !onAddComment}>Add comment</Button>
              <input className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-100" aria-label="Selected object annotation" value={annotationText} onChange={(event) => setAnnotationText(event.target.value)} disabled={!selectedElements.length} />
              <Button type="button" variant="outline" size="sm" className="mt-2 border-zinc-700 bg-zinc-950 text-xs text-zinc-100 hover:bg-zinc-800" onClick={() => onAddAnnotation?.(annotationText)} disabled={!selectedElements.length || !onAddAnnotation}>Add annotation</Button>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" className="border-zinc-700 bg-zinc-950 text-xs text-zinc-100 hover:bg-zinc-800" onClick={() => onVotePriority?.(1, priority)} disabled={!selectedElements.length || !onVotePriority}>Vote up</Button>
                <Button type="button" variant="outline" size="sm" className="border-zinc-700 bg-zinc-950 text-xs text-zinc-100 hover:bg-zinc-800" onClick={() => onVotePriority?.(-1, priority)} disabled={!selectedElements.length || !onVotePriority}>Vote down</Button>
                <select className="rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-100" aria-label="Selected object priority" value={priority} onChange={(event) => setPriority(event.target.value as CanvasReviewPriority)} disabled={!selectedElements.length}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
            </section>

            <div className="flex flex-col gap-3">
              {inspectorSections.map((section) => (
                <section key={section.label} className="rounded-xl border border-zinc-800 bg-zinc-900 p-3" aria-label={`${section.label} inspector section`}>
                  <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-500">{section.label}</p>
                  <p className="mt-1 text-sm font-medium text-zinc-100">{section.value}</p>
                  <p className="mt-1 text-xs leading-5 text-zinc-500">{section.detail}</p>
                </section>
              ))}
            </div>

            <div className="mt-auto rounded-xl border border-zinc-800 bg-zinc-900 p-3">
              <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                <HugeiconsIcon icon={AiBrain03Icon} data-icon="inline-start" strokeWidth={1.5} />
                Future canvas links
              </div>
              <ul className="flex flex-col gap-2 text-sm text-zinc-400">
                {futureLinks.map(({ label, icon }) => (
                  <li key={label} className="flex gap-2">
                    <HugeiconsIcon icon={icon} data-icon="inline-start" strokeWidth={1.5} />
                    {label}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </aside>
  );
}
