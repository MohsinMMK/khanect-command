import { useMemo } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight02Icon,
  CircleIcon,
  Cursor01Icon,
  Cursor02Icon,
  Delete01Icon,
  Delete02Icon,
  DiamondIcon,
  Download04Icon,
  EraserIcon,
  FramerIcon,
  LockIcon,
  MinusSignIcon,
  PencilEdit01Icon,
  SquareIcon,
  SquareUnlock01Icon,
  StickyNoteIcon,
  TextIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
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
    label: "Rectangle",
    shortcut: "R",
    description: "Create process blocks and cards.",
    icon: SquareIcon,
  },
  {
    id: "diamond",
    label: "Diamond",
    shortcut: "D",
    description: "Create decision nodes.",
    icon: DiamondIcon,
  },
  {
    id: "ellipse",
    label: "Ellipse",
    shortcut: "O",
    description: "Create start, end, and concept nodes.",
    icon: CircleIcon,
  },
  {
    id: "line",
    label: "Line",
    shortcut: "L",
    description: "Draw straight connectors.",
    icon: MinusSignIcon,
  },
  {
    id: "arrow",
    label: "Arrow",
    shortcut: "A",
    description: "Connect ideas and show flow direction.",
    icon: ArrowRight02Icon,
  },
  {
    id: "text",
    label: "Text",
    shortcut: "T",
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

function ToolbarButton({
  icon,
  label,
  shortcut,
  active,
  onClick,
  className,
}: {
  icon: typeof Cursor01Icon;
  label: string;
  shortcut?: string;
  active?: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={label}
            aria-pressed={active}
            onClick={onClick}
            className={cn(
              "h-9 w-9 rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-colors",
              active && "bg-blue-50 text-blue-700 hover:bg-blue-100 hover:text-blue-800 ring-1 ring-blue-200",
              className,
            )}
          />
        }
      >
        <HugeiconsIcon icon={icon} size={18} />
      </TooltipTrigger>
      <TooltipContent side="left" sideOffset={8} className="font-mono text-xs">
        <p>{label}{shortcut ? <kbd className="ml-1.5 text-[10px] text-zinc-400">{shortcut}</kbd> : null}</p>
      </TooltipContent>
    </Tooltip>
  );
}

function ToolbarSeparator() {
  return <div className="my-1 h-px w-6 bg-zinc-200" aria-hidden="true" />;
}

export function CanvasToolbar({ activeTool, onToolChange, onDeleteSelected, onClearCanvas, onExport, onCreateStickyNote, onCreateSection, onCreateFrame, onLockSelected, onUnlockSelected, hasLockedSelection, hasSelection }: CanvasToolbarProps) {
  const activeToolDetails = useMemo(
    () => canvasTools.find((tool) => tool.id === activeTool) ?? canvasTools[0],
    [activeTool],
  );

  return (
    <TooltipProvider delay={300}>
      <aside
        className="pointer-events-auto absolute right-4 top-1/2 z-30 -translate-y-1/2 flex flex-col items-center gap-0.5 rounded-2xl border border-zinc-200/80 bg-white/95 px-2 py-2 shadow-2xl backdrop-blur"
        aria-label="Canvas toolbar"
        role="toolbar"
        aria-orientation="vertical"
      >
        {/* Drawing tools */}
        {canvasTools.map((tool) => (
          <ToolbarButton
            key={tool.id}
            icon={tool.icon}
            label={tool.label}
            shortcut={tool.shortcut}
            active={tool.id === activeTool}
            onClick={() => onToolChange(tool.id)}
          />
        ))}

        <ToolbarSeparator />

        {/* Create actions */}
        <ToolbarButton
          icon={StickyNoteIcon}
          label="Sticky Note"
          onClick={onCreateStickyNote}
          className="text-amber-600 hover:text-amber-800 hover:bg-amber-50"
        />
        <ToolbarButton
          icon={TextIcon}
          label="Section"
          onClick={onCreateSection}
          className="text-violet-600 hover:text-violet-800 hover:bg-violet-50"
        />
        <ToolbarButton
          icon={FramerIcon}
          label="Frame"
          onClick={onCreateFrame}
          className="text-sky-600 hover:text-sky-800 hover:bg-sky-50"
        />

        <ToolbarSeparator />

        {/* Lock / Unlock */}
        {hasLockedSelection ? (
          <ToolbarButton
            icon={SquareUnlock01Icon}
            label="Unlock"
            onClick={onUnlockSelected ?? (() => {})}
            className="text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50"
          />
        ) : (
          <ToolbarButton
            icon={LockIcon}
            label="Lock"
            onClick={onLockSelected ?? (() => {})}
            className="text-amber-600 hover:text-amber-800 hover:bg-amber-50"
          />
        )}

        <ToolbarButton
          icon={Delete02Icon}
          label="Delete"
          shortcut="⌫"
          onClick={onDeleteSelected}
          className="text-zinc-600 hover:text-red-700 hover:bg-red-50"
        />

        <ToolbarSeparator />

        {/* Export */}
        <ToolbarButton
          icon={Download04Icon}
          label="Export PNG"
          onClick={() => onExport("png")}
        />
        <ToolbarButton
          icon={Download04Icon}
          label="Export SVG"
          onClick={() => onExport("svg")}
        />
      </aside>
    </TooltipProvider>
  );
}
