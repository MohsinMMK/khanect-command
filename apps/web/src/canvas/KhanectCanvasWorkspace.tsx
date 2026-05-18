import { useMemo, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft02Icon } from "@hugeicons/core-free-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { CanvasEngineHost } from "./CanvasEngineHost";
import { CanvasInspector } from "./CanvasInspector";
import { CanvasMobileNotice } from "./CanvasMobileNotice";
import { CanvasToolbar } from "./CanvasToolbar";
import { useCanvasScenePersistence } from "./useCanvasScenePersistence";
import type { CanvasEngineStatus, CanvasMeetingContext, CanvasSaveState } from "./canvasTypes";

interface KhanectCanvasWorkspaceProps {
  meeting?: CanvasMeetingContext;
  onBack?: () => void;
  onOpenMeetings?: () => void;
}

function statusLabel(status: CanvasEngineStatus) {
  if (status === "ready") return "Canvas ready";
  if (status === "error") return "Canvas unavailable";
  return "Loading engine";
}

function saveLabel(state: CanvasSaveState) {
  if (state === "loading") return "Loading saved scene";
  if (state === "saving") return "Saving scene";
  if (state === "saved") return "Scene saved";
  if (state === "failed") return "Save failed";
  if (state === "conflict") return "Save conflict";
  return "Local only";
}

export function KhanectCanvasWorkspace({ meeting, onBack, onOpenMeetings }: KhanectCanvasWorkspaceProps) {
  const [engineStatus, setEngineStatus] = useState<CanvasEngineStatus>("loading");
  const persistence = useCanvasScenePersistence(meeting?.id);
  const statusTone = useMemo(() => (engineStatus === "ready" ? "default" : "secondary"), [engineStatus]);
  const saveTone = useMemo(() => (persistence.saveState === "failed" || persistence.saveState === "conflict" ? "destructive" : "secondary"), [persistence.saveState]);
  const sourceLabel = meeting ? "Meeting canvas" : "Standalone workspace";
  const sourceDescription = meeting ? `Opened from ${meeting.title}` : "No meeting selected";
  const canRenderEngine = !meeting || persistence.saveState !== "loading";

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-50" aria-label="Khanect Canvas workspace">
      <div className="flex min-h-screen flex-col">
        <header className="flex min-h-16 flex-wrap items-center gap-3 border-b border-zinc-800 bg-zinc-950 px-4 md:px-5">
          <Button variant="outline" size="sm" onClick={onBack} className="border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800">
            <HugeiconsIcon icon={ArrowLeft02Icon} data-icon="inline-start" strokeWidth={1.5} />
            Command
          </Button>
          <Separator orientation="vertical" className="hidden min-h-7 bg-zinc-800 md:block" />
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900 font-heading text-xs font-semibold text-zinc-100">
              KC
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-zinc-500">{sourceLabel}</p>
              <h1 className="truncate font-heading text-lg font-semibold tracking-tight">Khanect Canvas</h1>
              <p className="truncate text-xs text-zinc-400">{sourceDescription}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={saveTone} className="font-mono text-[11px]">
              {saveLabel(persistence.saveState)}
            </Badge>
            <Badge variant={statusTone} className="font-mono text-[11px]">
              {statusLabel(engineStatus)}
            </Badge>
            <Button variant="ghost" size="sm" onClick={onOpenMeetings} className="hidden text-zinc-300 hover:bg-zinc-900 hover:text-zinc-50 sm:inline-flex">
              Open Meetings
            </Button>
          </div>
        </header>

        <CanvasMobileNotice />

        <section className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[72px_minmax(0,1fr)_auto]" aria-label="Canvas editor shell">
          <CanvasToolbar />

          <section className="relative order-1 min-h-[calc(100vh-9rem)] overflow-hidden bg-zinc-100 lg:order-2 lg:min-h-0" aria-label="Blank Khanect Canvas surface">
            <div className="pointer-events-none absolute left-4 top-4 z-10 max-w-sm rounded-xl border border-zinc-200 bg-zinc-50/95 p-4 text-zinc-900 shadow-sm">
              <div className="mb-2 flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-[10px]">Blank canvas</Badge>
                <Badge variant="secondary" className="font-mono text-[10px]">{saveLabel(persistence.saveState)}</Badge>
              </div>
              <h2 className="font-heading text-base font-semibold">Start drawing with select, shape, text, arrow, or hand.</h2>
              <p className="mt-1 text-sm text-zinc-600">{meeting ? `Meeting context: ${meeting.title}. ` : ""}Edits save to a versioned meeting scene; evidence links, Mermaid, AI objects, and exports land in later canvas phases.</p>
            </div>
            {canRenderEngine ? (
              <CanvasEngineHost
                key={persistence.scene?.id ?? "standalone"}
                mode="edit"
                height="100%"
                initialScene={persistence.scene?.scene_json ?? null}
                onSceneChange={persistence.scheduleSave}
                onStatusChange={setEngineStatus}
                className="h-full min-h-[560px]"
              />
            ) : (
              <div className="flex h-full min-h-[560px] items-center justify-center text-sm text-zinc-600" role="status">Loading saved canvas scene…</div>
            )}
          </section>

          {persistence.error ? (
            <div className="sr-only" role="status">{saveLabel(persistence.saveState)}: {persistence.error}</div>
          ) : null}

          {persistence.conflictScene ? (
            <div className="sr-only" role="status">Server has canvas scene version {persistence.conflictScene.version}; local edits were not overwritten.</div>
          ) : null}

          <CanvasInspector meeting={meeting} saveState={persistence.saveState} version={persistence.scene?.version} error={persistence.error} />
        </section>
      </div>
    </main>
  );
}
