import { useMemo } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight02Icon,
  CommandIcon,
  Cursor01Icon,
  Cursor02Icon,
  CircleIcon,
  Delete01Icon,
  Delete02Icon,
  DiamondIcon,
  Download04Icon,
  EraserIcon,
  FramerIcon,
  LayoutGridIcon,
  LockIcon,
  Menu01Icon,
  MinusSignIcon,
  PencilEdit01Icon,
  SquareIcon,
  StickyNoteIcon,
  TextIcon,
  SquareUnlock01Icon,
} from "@hugeicons/core-free-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CanvasExportFormat, CanvasToolId } from "./canvasTypes";

const canvasTools: Array<{
  id: CanvasToolId;
  label: string;
  shortcut: string;
  description: string;
  icon: typeof Cursor01Icon;
}> = [
  {
    id: "select",
    label: "Select",
    shortcut: "V",
    description: "Point, select, move, and resize objects.",
    icon: Cursor01Icon,
  },
  {
    id: "rectangle",
    label: "Rect",
    shortcut: "2",
    description: "Create process blocks and cards.",
    icon: SquareIcon,
  },
  {
    id: "diamond",
    label: "Diamond",
    shortcut: "3",
    description: "Create decision nodes.",
    icon: DiamondIcon,
  },
  {
    id: "ellipse",
    label: "Ellipse",
    shortcut: "4",
    description: "Create start, end, and concept nodes.",
    icon: CircleIcon,
  },
  {
    id: "line",
    label: "Line",
    shortcut: "6",
    description: "Draw straight connectors.",
    icon: MinusSignIcon,
  },
  {
    id: "arrow",
    label: "Arrow",
    shortcut: "7",
    description: "Connect ideas and show flow direction.",
    icon: ArrowRight02Icon,
  },
  {
    id: "text",
    label: "Text",
    shortcut: "8",
    description: "Drop labels and working notes.",
    icon: TextIcon,
  },
  {
    id: "draw",
    label: "Draw",
    shortcut: "P",
    description: "Sketch freehand marks.",
    icon: PencilEdit01Icon,
  },
  {
    id: "eraser",
    label: "Eraser",
    shortcut: "E",
    description: "Erase existing strokes and shapes.",
    icon: EraserIcon,
  },
  {
    id: "hand",
    label: "Hand",
    shortcut: "H",
    description: "Pan around the infinite surface.",
    icon: Cursor02Icon,
  },
];

interface CanvasToolbarProps {
  activeTool: CanvasToolId;
  onToolChange: (tool: CanvasToolId) => void;
  onDeleteSelected: () => void;
  onClearCanvas: () => void;
  onExport: (format: CanvasExportFormat) => void;
  onCreateStickyNote: () => void;
  onCreateSection: () => void;
  onCreateFrame: () => void;
  onOpenBoardMenu: () => void;
  onLockSelected?: () => void;
  onUnlockSelected?: () => void;
  hasLockedSelection?: boolean;
  hasSelection?: boolean;
}

export function CanvasToolbar({ activeTool, onToolChange, onDeleteSelected, onClearCanvas, onExport, onCreateStickyNote, onCreateSection, onCreateFrame, onOpenBoardMenu, onLockSelected, onUnlockSelected, hasLockedSelection, hasSelection }: CanvasToolbarProps) {
  const activeToolDetails = useMemo(
    () => canvasTools.find((tool) => tool.id === activeTool) ?? canvasTools[0],
    [activeTool],
  );

  return (
    <aside
      className="pointer-events-auto absolute bottom-5 left-1/2 z-30 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-full border border-zinc-200/80 bg-white/95 px-2 py-2 text-zinc-900 shadow-2xl backdrop-blur"
      aria-label="Canvas toolbar"
    >
      <Badge variant="outline" className="hidden shrink-0 rounded-full border-zinc-300 bg-white font-mono text-[10px] text-zinc-500 sm:inline-flex">
        <HugeiconsIcon icon={PencilEdit01Icon} size={12} /> Draw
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
                "h-11 min-w-11 flex-col justify-center gap-0.5 rounded-full px-2 text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950",
                isActive && "border border-blue-300 bg-blue-50 text-blue-900 shadow-sm",
              )}
            >
              <HugeiconsIcon icon={tool.icon} size={18} />
              <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">{tool.shortcut}</span>
            </Button>
          );
        })}
      </div>

      <div className="mx-1 h-8 w-px shrink-0 bg-zinc-200" aria-hidden="true" />

      <div className="flex gap-1" role="toolbar" aria-label="Khanect Canvas quick create actions">
        <Button type="button" variant="ghost" size="sm" title="Add sticky note" aria-label="Add sticky note" onClick={onCreateStickyNote} className="h-11 min-w-11 flex-col gap-0.5 rounded-full px-2 text-xs text-amber-800 hover:bg-amber-50">
          <span aria-hidden="true" className="text-base leading-none"><HugeiconsIcon icon={StickyNoteIcon} size={16} /></span>
          <span className="font-mono text-[9px] uppercase tracking-[0.14em]">Sticky</span>
        </Button>
        <Button type="button" variant="ghost" size="sm" title="Add section" aria-label="Add section" onClick={onCreateSection} className="h-11 min-w-11 flex-col gap-0.5 rounded-full px-2 text-xs text-violet-800 hover:bg-violet-50">
          <span aria-hidden="true" className="text-base leading-none"><HugeiconsIcon icon={LayoutGridIcon} size={16} /></span>
          <span className="font-mono text-[9px] uppercase tracking-[0.14em]">Section</span>
        </Button>
        <Button type="button" variant="ghost" size="sm" title="Add frame" aria-label="Add frame" onClick={onCreateFrame} className="h-11 min-w-11 flex-col gap-0.5 rounded-full px-2 text-xs text-sky-800 hover:bg-sky-50">
          <span aria-hidden="true" className="text-base leading-none"><HugeiconsIcon icon={FramerIcon} size={16} /></span>
          <span className="font-mono text-[9px] uppercase tracking-[0.14em]">Frame</span>
        </Button>
      </div>

      <div className="mx-1 h-8 w-px shrink-0 bg-zinc-200" aria-hidden="true" />

      <div className="flex gap-1" role="toolbar" aria-label="Khanect Canvas edit actions">
        {hasLockedSelection ? (
          <Button type="button" variant="ghost" size="sm" title="Unlock selected objects" onClick={onUnlockSelected} className="h-10 rounded-full px-3 text-xs text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800" disabled={!hasSelection}>
            <HugeiconsIcon icon={SquareUnlock01Icon} size={14} /> Unlock
          </Button>
        ) : (
          <Button type="button" variant="ghost" size="sm" title="Lock selected objects" onClick={onLockSelected} className="h-10 rounded-full px-3 text-xs text-amber-700 hover:bg-amber-50 hover:text-amber-800" disabled={!hasSelection}>
            <HugeiconsIcon icon={LockIcon} size={14} /> Lock
          </Button>
        )}
        <Button type="button" variant="ghost" size="sm" title="Delete selected objects" onClick={onDeleteSelected} className="h-10 rounded-full px-3 text-xs text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950">
          <HugeiconsIcon icon={Delete02Icon} size={14} /> Delete
        </Button>
        <Button type="button" variant="ghost" size="sm" title="Clear canvas" onClick={onClearCanvas} className="h-10 rounded-full px-3 text-xs text-red-700 hover:bg-red-50 hover:text-red-800">
          <HugeiconsIcon icon={Delete01Icon} size={14} /> Clear
        </Button>
      </div>

      <div className="mx-1 h-8 w-px shrink-0 bg-zinc-200" aria-hidden="true" />

      <div className="flex gap-1" role="toolbar" aria-label="Khanect Canvas secondary actions">
        <Button type="button" variant="outline" size="sm" title="Open templates, library, review, and export menu" onClick={onOpenBoardMenu} className="h-10 rounded-full border-zinc-200 bg-white px-3 text-xs text-zinc-700 hover:bg-zinc-100"><HugeiconsIcon icon={Menu01Icon} size={14} /> More</Button>
        <Button type="button" variant="outline" size="sm" title="Export PNG" onClick={() => onExport("png")} className="h-10 rounded-full border-zinc-200 bg-white px-3 text-xs text-zinc-700 hover:bg-zinc-100"><HugeiconsIcon icon={Download04Icon} size={14} /> PNG</Button>
        <Button type="button" variant="outline" size="sm" title="Export SVG" onClick={() => onExport("svg")} className="h-10 rounded-full border-zinc-200 bg-white px-3 text-xs text-zinc-700 hover:bg-zinc-100"><HugeiconsIcon icon={Download04Icon} size={14} /> SVG</Button>
      </div>

      <div className="hidden min-w-36 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-600 xl:block">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-400"><HugeiconsIcon icon={CommandIcon} size={12} className="mr-1 inline" />Active · {activeToolDetails.shortcut}</p>
        <p className="mt-1 font-medium text-zinc-900">{activeToolDetails.label}</p>
      </div>
    </aside>
  );
}
