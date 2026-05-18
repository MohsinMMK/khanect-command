import { useMemo, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Activity03Icon,
  AiBrain03Icon,
  ArrowLeft02Icon,
  Database02Icon,
  InformationCircleIcon,
  WorkflowSquare03Icon,
} from "@hugeicons/core-free-icons";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { CanvasEngineHost } from "./CanvasEngineHost";
import type { CanvasEngineStatus } from "./canvasTypes";

interface KhanectCanvasWorkspaceProps {
  onBack?: () => void;
  onOpenMeetings?: () => void;
}

const toolbarItems = ["Select", "Shape", "Text", "Arrow", "Hand"];

const inspectorSignals = [
  { label: "Scene", value: "Unsaved local draft" },
  { label: "Source", value: "Meeting link pending" },
  { label: "AI", value: "Commands arrive later" },
];

function statusLabel(status: CanvasEngineStatus) {
  if (status === "ready") return "Canvas ready";
  if (status === "error") return "Canvas unavailable";
  return "Loading engine";
}

export function KhanectCanvasWorkspace({ onBack, onOpenMeetings }: KhanectCanvasWorkspaceProps) {
  const [engineStatus, setEngineStatus] = useState<CanvasEngineStatus>("loading");
  const statusTone = useMemo(() => (engineStatus === "ready" ? "default" : "secondary"), [engineStatus]);

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-50" aria-label="Khanect Canvas workspace">
      <div className="flex min-h-screen flex-col">
        <header className="flex min-h-16 flex-wrap items-center gap-3 border-b border-zinc-800 bg-zinc-950 px-4 md:px-5">
          <Button variant="outline" size="sm" onClick={onBack} className="border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800">
            <HugeiconsIcon icon={ArrowLeft02Icon} data-icon="inline-start" size={16} strokeWidth={1.5} />
            Command
          </Button>
          <Separator orientation="vertical" className="hidden min-h-7 bg-zinc-800 md:block" />
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900 font-heading text-xs font-semibold text-zinc-100">
              KC
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-zinc-500">Standalone workspace</p>
              <h1 className="truncate font-heading text-lg font-semibold tracking-tight">Khanect Canvas</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={statusTone} className="font-mono text-[11px]">
              {statusLabel(engineStatus)}
            </Badge>
            <Button variant="ghost" size="sm" onClick={onOpenMeetings} className="hidden text-zinc-300 hover:bg-zinc-900 hover:text-zinc-50 sm:inline-flex">
              Open Meetings
            </Button>
          </div>
        </header>

        <Alert className="m-3 border-amber-400/40 bg-amber-400/10 text-amber-100 md:hidden">
          <HugeiconsIcon icon={InformationCircleIcon} data-icon="inline-start" size={16} strokeWidth={1.5} />
          <AlertTitle>Desktop canvas first</AlertTitle>
          <AlertDescription>Mobile opens for review. Full editing is tuned for desktop pointer and keyboard use.</AlertDescription>
        </Alert>

        <section className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[72px_minmax(0,1fr)_320px]" aria-label="Canvas editor shell">
          <aside className="order-2 flex items-center gap-2 overflow-x-auto border-t border-zinc-800 bg-zinc-925 px-3 py-2 lg:order-1 lg:flex-col lg:border-r lg:border-t-0 lg:px-2 lg:py-4" aria-label="Canvas toolbar">
            {toolbarItems.map((item) => (
              <Button key={item} variant="ghost" size="sm" className="min-w-16 justify-center rounded-lg text-zinc-300 hover:bg-zinc-800 hover:text-zinc-50 lg:min-h-12 lg:min-w-0 lg:flex-col lg:px-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em]">{item.slice(0, 2)}</span>
                <span className="text-[11px]">{item}</span>
              </Button>
            ))}
          </aside>

          <section className="relative order-1 min-h-[calc(100vh-9rem)] overflow-hidden bg-zinc-100 lg:order-2 lg:min-h-0" aria-label="Blank Khanect Canvas surface">
            <div className="pointer-events-none absolute left-4 top-4 z-10 max-w-sm rounded-xl border border-zinc-200 bg-zinc-50/95 p-4 text-zinc-900 shadow-sm">
              <div className="mb-2 flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-[10px]">Blank canvas</Badge>
                <Badge variant="secondary" className="font-mono text-[10px]">Local</Badge>
              </div>
              <h2 className="font-heading text-base font-semibold">Start drawing with select, shape, text, arrow, or hand.</h2>
              <p className="mt-1 text-sm text-zinc-600">Scene persistence, meeting evidence, Mermaid, AI objects, and exports land in later canvas phases.</p>
            </div>
            <CanvasEngineHost mode="edit" height="100%" onStatusChange={setEngineStatus} className="h-full min-h-[560px]" />
          </section>

          <aside className="order-3 hidden border-l border-zinc-800 bg-zinc-950 p-4 lg:flex lg:flex-col lg:gap-4" aria-label="Canvas inspector placeholder">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-zinc-500">Inspector</p>
                <h2 className="font-heading text-base font-semibold">Source and status</h2>
              </div>
              <Badge variant="outline" className="border-zinc-700 font-mono text-[10px] text-zinc-300">Phase 22</Badge>
            </div>
            <Separator className="bg-zinc-800" />
            <div className="flex flex-col gap-3">
              {inspectorSignals.map((signal) => (
                <div key={signal.label} className="rounded-xl border border-zinc-800 bg-zinc-900 p-3">
                  <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-500">{signal.label}</p>
                  <p className="mt-1 text-sm text-zinc-200">{signal.value}</p>
                </div>
              ))}
            </div>
            <div className="mt-auto rounded-xl border border-zinc-800 bg-zinc-900 p-3">
              <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                <HugeiconsIcon icon={AiBrain03Icon} size={16} strokeWidth={1.5} />
                Future canvas links
              </div>
              <ul className="flex flex-col gap-2 text-sm text-zinc-400">
                <li className="flex gap-2"><HugeiconsIcon icon={WorkflowSquare03Icon} size={14} strokeWidth={1.5} />Meeting artifacts</li>
                <li className="flex gap-2"><HugeiconsIcon icon={Database02Icon} size={14} strokeWidth={1.5} />Transcript evidence</li>
                <li className="flex gap-2"><HugeiconsIcon icon={Activity03Icon} size={14} strokeWidth={1.5} />Export jobs</li>
              </ul>
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
}
