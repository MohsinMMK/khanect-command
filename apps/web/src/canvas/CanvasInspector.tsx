import { useEffect, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Activity03Icon,
  AiBrain01Icon,
  AiBrain03Icon,
  ArrowDown01Icon,
  ArrowLeft02Icon,
  ArrowRight02Icon,
  ArrowUp01Icon,
  AlertDiamondIcon,
  Alert02Icon,
  Calendar01Icon,
  Comment01Icon,
  Cursor01Icon,
  Database02Icon,
  Download04Icon,
  HelpCircleIcon,
  InformationCircleIcon,
  LayersIcon,
  LinkIcon,
  LockIcon,
  MinusSignIcon,
  NoteIcon,
  PaintBoardIcon,
  RefreshIcon,
  Search02Icon,
  HappyIcon,
  SquareUnlock01Icon,
  WorkflowSquare03Icon,
} from "@hugeicons/core-free-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

import { reviewMetadataForElement } from "./reviewWidgets";
import type { CanvasReviewPriority } from "./reviewWidgets";
import type { CanvasEvidenceRef, CanvasMeetingContext, CanvasReaction, CanvasSaveState, CanvasSelectedElement } from "./canvasTypes";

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

const REACTION_EMOJIS = ["👍", "👎", "❤️", "🔥", "⭐", "🎯", "⚠️", "✅", "❌", "💡"];

interface CanvasInspectorProps {
  meeting?: CanvasMeetingContext;
  saveState?: CanvasSaveState;
  version?: number;
  error?: string;
  selectedElements?: CanvasSelectedElement[];
  forceOpen?: boolean;
  onOpenEvidence?: (ref: CanvasEvidenceRef) => void;
  onRegenerateSelected?: () => void;
  regenerationMessage?: string;
  onAddComment?: (text: string) => void;
  onAddAnnotation?: (text: string) => void;
  onVotePriority?: (voteDelta: number, priority?: CanvasReviewPriority) => void;
  onLockSelected?: () => void;
  onUnlockSelected?: () => void;
  onAddReaction?: (emoji: string) => void;
  onRemoveReaction?: (emoji: string) => void;
  reactions?: CanvasReaction[];
}

export function CanvasInspector({ meeting, saveState = "idle", version, error, selectedElements = [], forceOpen, onOpenEvidence, onRegenerateSelected, regenerationMessage, onAddComment, onAddAnnotation, onVotePriority, onLockSelected, onUnlockSelected, onAddReaction, onRemoveReaction, reactions = [] }: CanvasInspectorProps) {
  const [open, setOpen] = useState(forceOpen || selectedElements.length > 0);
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
  const hasSelection = selectedElements.length > 0;
  const hasLockedElements = selectedElements.some((el) => el.locked);
  const allLocked = hasSelection && selectedElements.every((el) => el.locked);

  // Group reactions by emoji for display
  const reactionGroups = reactions.reduce<Map<string, number>>((acc, r) => {
    acc.set(r.emoji, (acc.get(r.emoji) ?? 0) + 1);
    return acc;
  }, new Map());

  useEffect(() => {
    if (forceOpen) {
      setOpen(true);
    } else {
      setOpen(hasSelection);
    }
  }, [hasSelection, forceOpen]);

  return (
    <aside
      className={cn(
        "order-3 hidden border-l border-zinc-200 bg-white/95 p-4 text-zinc-900 shadow-xl transition-[width] duration-200 ease-out lg:flex lg:flex-col lg:gap-4 overflow-hidden",
        open ? "lg:w-80" : "lg:w-16 lg:px-2",
      )}
      aria-label="Canvas inspector placeholder"
    >
      <Collapsible open={open} onOpenChange={setOpen} className="flex min-h-0 flex-1 flex-col gap-4">
        <div className={cn("flex items-center gap-2", open ? "justify-between" : "justify-center")}>
          {open ? (
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-zinc-500"><HugeiconsIcon icon={Search02Icon} size={14} className="mr-1 inline" /> Inspector</p>
              <h2 className="font-heading text-base font-semibold">{hasSelection ? "Object context" : "Board context"}</h2>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1">
              <HugeiconsIcon icon={Search02Icon} size={14} className="text-zinc-500" />
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500 [writing-mode:vertical-rl]">Inspector</p>
            </div>
          )}
          <CollapsibleTrigger render={<Button type="button" variant="outline" size="sm" className="border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100" />}>
            {open ? <HugeiconsIcon icon={ArrowLeft02Icon} size={16} /> : <HugeiconsIcon icon={ArrowRight02Icon} size={16} />} {open ? "Collapse" : "Open"}
          </CollapsibleTrigger>
        </div>

        {open ? <Separator className="bg-zinc-200" /> : null}

        <CollapsibleContent className="min-h-0 flex-1 overflow-y-auto data-[ending-style]:opacity-0 data-[starting-style]:opacity-0">
          <div className="flex h-full flex-col gap-4">
            <div className="flex flex-wrap gap-2" aria-label="Inspector groups">
              <Badge variant="outline" className="w-fit border-zinc-200 bg-white font-mono text-[10px] text-zinc-600"><HugeiconsIcon icon={PaintBoardIcon} size={12} /> Style</Badge>
              <Badge variant="outline" className="w-fit border-zinc-200 bg-white font-mono text-[10px] text-zinc-600"><HugeiconsIcon icon={Database02Icon} size={12} /> Evidence/Data</Badge>
              <Badge variant="outline" className="w-fit border-zinc-200 bg-white font-mono text-[10px] text-zinc-600"><HugeiconsIcon icon={Comment01Icon} size={12} /> Review</Badge>
            </div>

            {!hasSelection ? (
              <section className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/70 p-2" aria-label="No selection inspector state">
                <p className="text-xs font-medium text-zinc-700"><HugeiconsIcon icon={Cursor01Icon} size={16} className="mr-1.5 inline" /> Nothing selected</p>
                <p className="mt-0.5 text-[11px] leading-4 text-zinc-500"><HugeiconsIcon icon={InformationCircleIcon} size={14} className="mr-1 inline" /> Select object for evidence, comments, votes, and context.</p>
              </section>
            ) : null}

            <section className="rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm" aria-label="Selected evidence inspector section">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-500"><HugeiconsIcon icon={Database02Icon} size={14} className="mr-1 inline" /> Evidence/Data</p>
              <p className="mt-1 text-sm font-medium text-zinc-900"><HugeiconsIcon icon={LayersIcon} size={14} className="mr-1 inline" /> {selectedElements.length ? `${selectedElements.length} selected object${selectedElements.length === 1 ? "" : "s"}` : "No object selected"}</p>
              {selectedElements.length ? (
                <Button type="button" variant="outline" size="sm" className="mt-2 border-zinc-200 bg-white text-xs text-zinc-700 hover:bg-zinc-100" onClick={onRegenerateSelected} disabled={!onRegenerateSelected}>
                  <HugeiconsIcon icon={RefreshIcon} size={14} /> Regenerate from linked context
                </Button>
              ) : null}
              {regenerationMessage ? <p className="mt-2 rounded-lg border border-zinc-200 bg-zinc-50 p-2 text-xs leading-5 text-zinc-700" role="status">{regenerationMessage}</p> : null}
              {generatedMissingEvidence ? <p className="mt-2 rounded-lg border border-amber-700 bg-amber-950/40 p-2 text-xs leading-5 text-amber-200" role="status">Generated object has no linked evidence.</p> : null}
              {selectedRefs.length ? (
                <ul className="mt-3 flex flex-col gap-2">
                  {selectedRefs.map((ref, index) => (
                    <li key={`${ref.type}:${ref.id ?? index}`} className="rounded-lg border border-zinc-200 bg-zinc-50 p-2 text-xs text-zinc-700">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="font-mono text-[10px]"><HugeiconsIcon icon={Database02Icon} size={10} /> {ref.type}</Badge>
                        <span className="font-medium text-zinc-900">{ref.label || ref.id || "Source reference"}</span>
                      </div>
                      {ref.snippet ? <p className="mt-1 leading-5 text-zinc-600">{ref.snippet}</p> : null}
                      {ref.id ? <p className="mt-1 font-mono text-[10px] text-zinc-500"><HugeiconsIcon icon={LinkIcon} size={10} className="mr-1 inline" /> {ref.id}</p> : null}
                      {ref.type === "transcript_segment" && ref.id && onOpenEvidence ? (
                        <Button type="button" variant="outline" size="sm" className="mt-2 h-7 border-zinc-200 bg-white px-2 text-[11px] text-zinc-700 hover:bg-zinc-100" onClick={() => onOpenEvidence(ref)}>
                          <HugeiconsIcon icon={Database02Icon} size={12} /> Open transcript source
                        </Button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : !generatedMissingEvidence ? (
                <p className="mt-2 text-xs leading-5 text-zinc-500"><HugeiconsIcon icon={Database02Icon} size={14} className="mr-1 inline" /> Select generated canvas objects to inspect linked meeting evidence.</p>
              ) : null}
            </section>

            <section className="rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm" aria-label="Selected object review controls">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-500"><HugeiconsIcon icon={Comment01Icon} size={14} className="mr-1 inline" /> Review</p>
              <p className="mt-1 text-xs leading-5 text-zinc-600">Comments: {commentCount}. Annotations: {annotationCount}. Votes: {totalVotes}.</p>
              <input className="mt-2 w-full rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-900" aria-label="Selected object comment" value={commentText} onChange={(event) => setCommentText(event.target.value)} disabled={!selectedElements.length} />
              <Button type="button" variant="outline" size="sm" className="mt-2 border-zinc-200 bg-white text-xs text-zinc-700 hover:bg-zinc-100" onClick={() => onAddComment?.(commentText)} disabled={!selectedElements.length || !onAddComment}><HugeiconsIcon icon={Comment01Icon} size={14} /> Add comment</Button>
              <input className="mt-2 w-full rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-900" aria-label="Selected object annotation" value={annotationText} onChange={(event) => setAnnotationText(event.target.value)} disabled={!selectedElements.length} />
              <Button type="button" variant="outline" size="sm" className="mt-2 border-zinc-200 bg-white text-xs text-zinc-700 hover:bg-zinc-100" onClick={() => onAddAnnotation?.(annotationText)} disabled={!selectedElements.length || !onAddAnnotation}><HugeiconsIcon icon={NoteIcon} size={14} /> Add annotation</Button>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" className="border-zinc-200 bg-white text-xs text-zinc-700 hover:bg-zinc-100" onClick={() => onVotePriority?.(1, priority)} disabled={!selectedElements.length || !onVotePriority}><HugeiconsIcon icon={ArrowUp01Icon} size={14} /> Vote up</Button>
                <Button type="button" variant="outline" size="sm" className="border-zinc-200 bg-white text-xs text-zinc-700 hover:bg-zinc-100" onClick={() => onVotePriority?.(-1, priority)} disabled={!selectedElements.length || !onVotePriority}><HugeiconsIcon icon={ArrowDown01Icon} size={14} /> Vote down</Button>
                <select className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-900" aria-label="Selected object priority" value={priority} onChange={(event) => setPriority(event.target.value as CanvasReviewPriority)} disabled={!selectedElements.length}>
                  <option value="low">Low priority</option>
                  <option value="medium">Medium priority</option>
                  <option value="high">High priority</option>
                  <option value="critical">Critical priority</option>
                </select>
              </div>
            </section>

            {hasSelection ? (
              <section className="rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm" aria-label="Element lock status">
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-500"><HugeiconsIcon icon={LockIcon} size={14} className="mr-1 inline" /> Lock Status</p>
                <div className="mt-2 flex items-center gap-2">
                  <Badge variant={allLocked ? "secondary" : "outline"} className={cn("text-[10px]", allLocked ? "border-amber-300 bg-amber-50 text-amber-800" : "border-zinc-200 text-zinc-600")}>
                    <HugeiconsIcon icon={allLocked ? LockIcon : SquareUnlock01Icon} size={10} /> {allLocked ? "Locked" : hasLockedElements ? "Mixed" : "Unlocked"}
                  </Badge>
                  {allLocked ? (
                    <Button type="button" variant="outline" size="sm" className="h-7 border-zinc-200 bg-white px-2 text-[11px] text-emerald-700 hover:bg-emerald-50" onClick={onUnlockSelected}>
                      <HugeiconsIcon icon={SquareUnlock01Icon} size={12} /> Unlock
                    </Button>
                  ) : (
                    <Button type="button" variant="outline" size="sm" className="h-7 border-zinc-200 bg-white px-2 text-[11px] text-amber-700 hover:bg-amber-50" onClick={onLockSelected}>
                      <HugeiconsIcon icon={LockIcon} size={12} /> Lock
                    </Button>
                  )}
                </div>
              </section>
            ) : null}

            <section className="rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm" aria-label="Emoji reactions">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-500"><HugeiconsIcon icon={HappyIcon} size={14} className="mr-1 inline" /> Reactions</p>
              {reactionGroups.size > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {Array.from(reactionGroups.entries()).map(([emoji, count]) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => onRemoveReaction?.(emoji)}
                      className="flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-800 transition-colors hover:bg-blue-100"
                      title={`Remove ${emoji} reaction`}
                    >
                      {emoji} <span className="font-mono text-[10px]">{count}</span>
                    </button>
                  ))}
                </div>
              ) : null}
              <div className="mt-2 flex flex-wrap gap-1">
                {REACTION_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => onAddReaction?.(emoji)}
                    className="rounded-lg border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-sm transition-colors hover:scale-110 hover:border-zinc-300 hover:bg-zinc-100"
                    title={`React with ${emoji}`}
                    disabled={!hasSelection}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </section>

            <div className="flex flex-col gap-3">
              {inspectorSections.map((section) => {
                const sectionIcons: Record<string, React.ComponentProps<typeof HugeiconsIcon>['icon']> = {
                  Scene: PaintBoardIcon,
                  Source: Calendar01Icon,
                  Export: Download04Icon,
                  Status: Activity03Icon,
                };
                return (
                <section key={section.label} className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3" aria-label={`${section.label} inspector section`}>
                  <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-500"><HugeiconsIcon icon={sectionIcons[section.label] ?? Activity03Icon} size={14} className="mr-1 inline" /> {section.label}</p>
                  <p className="mt-1 text-sm font-medium text-zinc-900">{section.value}</p>
                  <p className="mt-1 text-xs leading-5 text-zinc-600">{section.detail}</p>
                </section>
              );
              })}
            </div>

            <div className="mt-auto rounded-2xl border border-zinc-200 bg-zinc-50 p-3">
              <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                <HugeiconsIcon icon={AiBrain03Icon} data-icon="inline-start" strokeWidth={1.5} />
                Future canvas links
              </div>
              <ul className="flex flex-col gap-2 text-sm text-zinc-600">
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
