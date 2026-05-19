import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CanvasExportFormat, CanvasToolId } from "./canvasTypes";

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
    description: "Point, select, move, and resize objects.",
  },
  {
    id: "rectangle",
    label: "Rect",
    shortcut: "2",
    description: "Create process blocks and cards.",
  },
  {
    id: "diamond",
    label: "Diamond",
    shortcut: "3",
    description: "Create decision nodes.",
  },
  {
    id: "ellipse",
    label: "Ellipse",
    shortcut: "4",
    description: "Create start, end, and concept nodes.",
  },
  {
    id: "line",
    label: "Line",
    shortcut: "6",
    description: "Draw straight connectors.",
  },
  {
    id: "arrow",
    label: "Arrow",
    shortcut: "7",
    description: "Connect ideas and show flow direction.",
  },
  {
    id: "text",
    label: "Text",
    shortcut: "8",
    description: "Drop labels and working notes.",
  },
  {
    id: "draw",
    label: "Draw",
    shortcut: "P",
    description: "Sketch freehand marks.",
  },
  {
    id: "eraser",
    label: "Eraser",
    shortcut: "E",
    description: "Erase existing strokes and shapes.",
  },
  {
    id: "hand",
    label: "Hand",
    shortcut: "H",
    description: "Pan around the infinite surface.",
  },
];

interface CanvasToolbarProps {
  activeTool: CanvasToolId;
  onToolChange: (tool: CanvasToolId) => void;
  onDeleteSelected: () => void;
  onClearCanvas: () => void;
  onExport: (format: CanvasExportFormat) => void;
}

export function CanvasToolbar({ activeTool, onToolChange, onDeleteSelected, onClearCanvas, onExport }: CanvasToolbarProps) {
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
          Core tools
        </Badge>
        <p className="text-[11px] leading-4 text-zinc-500">Manual diagram controls are bound to Khanect Canvas.</p>
      </div>

      <div className="flex gap-2 lg:flex-col" role="toolbar" aria-label="Khanect Canvas drawing tools">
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
              onClick={() => onToolChange(tool.id)}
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

      <div className="flex gap-2 lg:flex-col" role="toolbar" aria-label="Khanect Canvas edit actions">
        <Button type="button" variant="ghost" size="sm" onClick={onDeleteSelected} className="min-w-24 rounded-xl text-zinc-300 hover:bg-zinc-800 hover:text-zinc-50 lg:min-w-0">
          Delete
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onClearCanvas} className="min-w-24 rounded-xl text-red-200 hover:bg-red-950/60 hover:text-red-100 lg:min-w-0">
          Clear
        </Button>
      </div>

      <div className="flex gap-2 lg:flex-col" role="toolbar" aria-label="Khanect Canvas export actions">
        <Button type="button" variant="outline" size="sm" onClick={() => onExport("png")} className="min-w-24 border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800 lg:min-w-0">
          PNG
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => onExport("svg")} className="min-w-24 border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800 lg:min-w-0">
          SVG
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => onExport("slides")} className="min-w-24 border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800 lg:min-w-0">
          Slides
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => onExport("markdown")} className="min-w-24 border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800 lg:min-w-0">
          MD
        </Button>
      </div>

      <div className="hidden rounded-xl border border-zinc-800 bg-zinc-900 p-2 lg:mt-auto lg:block">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Active</p>
        <p className="mt-1 text-sm font-medium text-zinc-100">{activeToolDetails.label}</p>
        <p className="mt-1 text-[11px] leading-4 text-zinc-500">{activeToolDetails.description}</p>
      </div>
    </aside>
  );
}
