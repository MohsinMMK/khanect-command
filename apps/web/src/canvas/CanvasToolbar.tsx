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
  icon: string;
}> = [
  {
    id: "select",
    label: "Select",
    shortcut: "V",
    description: "Point, select, move, and resize objects.",
    icon: "↖",
  },
  {
    id: "rectangle",
    label: "Rect",
    shortcut: "2",
    description: "Create process blocks and cards.",
    icon: "□",
  },
  {
    id: "diamond",
    label: "Diamond",
    shortcut: "3",
    description: "Create decision nodes.",
    icon: "◇",
  },
  {
    id: "ellipse",
    label: "Ellipse",
    shortcut: "4",
    description: "Create start, end, and concept nodes.",
    icon: "○",
  },
  {
    id: "line",
    label: "Line",
    shortcut: "6",
    description: "Draw straight connectors.",
    icon: "╱",
  },
  {
    id: "arrow",
    label: "Arrow",
    shortcut: "7",
    description: "Connect ideas and show flow direction.",
    icon: "→",
  },
  {
    id: "text",
    label: "Text",
    shortcut: "8",
    description: "Drop labels and working notes.",
    icon: "T",
  },
  {
    id: "draw",
    label: "Draw",
    shortcut: "P",
    description: "Sketch freehand marks.",
    icon: "✎",
  },
  {
    id: "eraser",
    label: "Eraser",
    shortcut: "E",
    description: "Erase existing strokes and shapes.",
    icon: "⌫",
  },
  {
    id: "hand",
    label: "Hand",
    shortcut: "H",
    description: "Pan around the infinite surface.",
    icon: "✋",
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
      className="pointer-events-auto absolute left-1/2 top-20 z-20 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 overflow-x-auto rounded-2xl border border-zinc-200/80 bg-white/92 px-2 py-2 text-zinc-900 shadow-xl backdrop-blur lg:top-4"
      aria-label="Canvas toolbar"
    >
      <Badge variant="outline" className="hidden shrink-0 border-zinc-300 bg-white font-mono text-[10px] text-zinc-500 sm:inline-flex">
        Tools
      </Badge>

      <div className="flex gap-1" role="toolbar" aria-label="Khanect Canvas drawing tools">
        {canvasTools.map((tool) => {
          const isActive = tool.id === activeTool;

          return (
            <Button
              key={tool.id}
              type="button"
              variant={isActive ? "secondary" : "ghost"}
              size="sm"
              aria-label={`Use ${tool.label} tool (${tool.shortcut})`}
              aria-pressed={isActive}
              title={`${tool.label} (${tool.shortcut}): ${tool.description}`}
              onClick={() => onToolChange(tool.id)}
              className={cn(
                "h-12 min-w-12 flex-col justify-center gap-0.5 rounded-xl px-2 text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950",
                isActive && "border border-blue-300 bg-blue-50 text-blue-900 shadow-sm",
              )}
            >
              <span aria-hidden="true" className="text-base leading-none">{tool.icon}</span>
              <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">{tool.shortcut}</span>
            </Button>
          );
        })}
      </div>

      <div className="mx-1 h-8 w-px shrink-0 bg-zinc-200" aria-hidden="true" />

      <div className="flex gap-1" role="toolbar" aria-label="Khanect Canvas edit actions">
        <Button type="button" variant="ghost" size="sm" title="Delete selected objects" onClick={onDeleteSelected} className="h-10 rounded-xl px-3 text-xs text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950">
          Delete
        </Button>
        <Button type="button" variant="ghost" size="sm" title="Clear canvas" onClick={onClearCanvas} className="h-10 rounded-xl px-3 text-xs text-red-700 hover:bg-red-50 hover:text-red-800">
          Clear
        </Button>
      </div>

      <div className="mx-1 h-8 w-px shrink-0 bg-zinc-200" aria-hidden="true" />

      <div className="flex gap-1" role="toolbar" aria-label="Khanect Canvas export actions">
        <Button type="button" variant="outline" size="sm" title="Export PNG" onClick={() => onExport("png")} className="h-10 rounded-xl border-zinc-200 bg-white px-3 text-xs text-zinc-700 hover:bg-zinc-100">PNG</Button>
        <Button type="button" variant="outline" size="sm" title="Export SVG" onClick={() => onExport("svg")} className="h-10 rounded-xl border-zinc-200 bg-white px-3 text-xs text-zinc-700 hover:bg-zinc-100">SVG</Button>
        <Button type="button" variant="outline" size="sm" title="Export slides markdown" onClick={() => onExport("slides")} className="h-10 rounded-xl border-zinc-200 bg-white px-3 text-xs text-zinc-700 hover:bg-zinc-100">Slides</Button>
        <Button type="button" variant="outline" size="sm" title="Export technical Markdown" onClick={() => onExport("markdown")} className="h-10 rounded-xl border-zinc-200 bg-white px-3 text-xs text-zinc-700 hover:bg-zinc-100">MD</Button>
      </div>

      <div className="hidden min-w-36 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-600 xl:block">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-400">Active · {activeToolDetails.shortcut}</p>
        <p className="mt-1 font-medium text-zinc-900">{activeToolDetails.label}</p>
      </div>
    </aside>
  );
}
