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

import type { CanvasMeetingContext, CanvasSaveState } from "./canvasTypes";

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

interface CanvasInspectorProps {
  meeting?: CanvasMeetingContext;
  saveState?: CanvasSaveState;
  version?: number;
  error?: string;
}

export function CanvasInspector({ meeting, saveState = "idle", version, error }: CanvasInspectorProps) {
  const [open, setOpen] = useState(true);
  const inspectorSections = getInspectorSections(meeting, saveState, version, error);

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
              Phase 23 persistence
            </Badge>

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
