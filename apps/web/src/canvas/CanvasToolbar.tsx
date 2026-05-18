import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type CanvasToolId = "select" | "shape" | "text" | "arrow" | "hand";

const canvasTools: Array<{
  id: CanvasToolId;
  label: string;
  shortcut: string;
  description: string;
}> = [
  {
    id: "select",
    label: "Select",
    shortcut: "V",
    description: "Point, select, and move objects.",
  },
  {
    id: "shape",
    label: "Shape",
    shortcut: "R",
    description: "Sketch rectangles and diagram blocks.",
  },
  {
    id: "text",
    label: "Text",
    shortcut: "T",
    description: "Drop labels and working notes.",
  },
  {
    id: "arrow",
    label: "Arrow",
    shortcut: "A",
    description: "Connect ideas and flow direction.",
  },
  {
    id: "hand",
    label: "Hand",
    shortcut: "H",
    description: "Pan around the infinite surface.",
  },
];

export function CanvasToolbar() {
  const [activeTool, setActiveTool] = useState<CanvasToolId>("select");
  const activeToolDetails = useMemo(
    () => canvasTools.find((tool) => tool.id === activeTool) ?? canvasTools[0],
    [activeTool],
  );

  return (
    <aside
      className="order-2 flex items-center gap-2 overflow-x-auto border-t border-zinc-800 bg-zinc-925 px-3 py-2 lg:order-1 lg:flex-col lg:items-stretch lg:border-r lg:border-t-0 lg:px-2 lg:py-4"
      aria-label="Canvas toolbar"
    >
      <div className="hidden flex-col gap-1 px-1 pb-2 lg:flex">
        <Badge variant="outline" className="border-zinc-700 font-mono text-[10px] text-zinc-300">
          Shell tools
        </Badge>
        <p className="text-[11px] leading-4 text-zinc-500">Engine binding deepens in Phase 24.</p>
      </div>

      <div className="flex gap-2 lg:flex-col" role="toolbar" aria-label="Khanect Canvas prototype tools">
        {canvasTools.map((tool) => {
          const isActive = tool.id === activeTool;

          return (
            <Button
              key={tool.id}
              type="button"
              variant={isActive ? "secondary" : "ghost"}
              size="sm"
              aria-pressed={isActive}
              title={`${tool.label}: ${tool.description}`}
              onClick={() => setActiveTool(tool.id)}
              className={cn(
                "min-w-20 justify-center rounded-xl text-zinc-300 hover:bg-zinc-800 hover:text-zinc-50 lg:min-h-14 lg:min-w-0 lg:flex-col lg:px-2",
                isActive && "border border-zinc-700 bg-zinc-800 text-zinc-50",
              )}
            >
              <span className="font-mono text-[10px] uppercase tracking-[0.18em]">{tool.shortcut}</span>
              <span className="text-[11px]">{tool.label}</span>
            </Button>
          );
        })}
      </div>

      <div className="hidden rounded-xl border border-zinc-800 bg-zinc-900 p-2 lg:mt-auto lg:block">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Active</p>
        <p className="mt-1 text-sm font-medium text-zinc-100">{activeToolDetails.label}</p>
        <p className="mt-1 text-[11px] leading-4 text-zinc-500">Prototype selector, canvas-native tool binding comes later.</p>
      </div>
    </aside>
  );
}
