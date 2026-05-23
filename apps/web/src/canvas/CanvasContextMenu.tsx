/**
 * Khanect Canvas — right-click context menu overlay.
 *
 * Renders a floating menu at the click position with context-sensitive
 * actions for selected canvas elements.
 */
import { useCallback, useEffect, useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowUp01Icon,
  ArrowDown01Icon,
  Comment01Icon,
  Copy01Icon,
  Delete02Icon,
  LockIcon,
  HappyIcon,
  SquareUnlock01Icon,
} from "@hugeicons/core-free-icons";
import type { CanvasContextMenuAction } from "./canvasTypes";
import type { CanvasReviewPriority } from "./reviewWidgets";

interface CanvasContextMenuProps {
  /** Screen-space coordinates where the right-click happened. */
  position: { x: number; y: number } | null;
  /** Whether there are selected elements on the canvas. */
  hasSelection: boolean;
  /** Whether the current selection includes locked elements. */
  hasLockedElements: boolean;
  /** Called when a menu action is chosen. */
  onAction: (action: CanvasContextMenuAction) => void;
  /** Called when the menu should close (e.g. click outside). */
  onClose: () => void;
}

type MenuGroup = {
  label: string;
  items: Array<{
    action: CanvasContextMenuAction;
    label: string;
    icon: typeof LockIcon | typeof SquareUnlock01Icon;
    className?: string;
    disabled?: boolean;
  }>;
};

const PRIORITY_COLORS: Record<string, string> = {
  low: "text-zinc-600",
  medium: "text-blue-700",
  high: "text-amber-700",
  critical: "text-red-700",
};

export function CanvasContextMenu({ position, hasSelection, hasLockedElements, onAction, onClose }: CanvasContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);

  // Close on escape key or click outside
  useEffect(() => {
    if (!position) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside, true);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside, true);
    };
  }, [position, onClose]);

  const handleAction = useCallback(
    (action: CanvasContextMenuAction) => {
      onAction(action);
      onClose();
    },
    [onAction, onClose],
  );

  if (!position) return null;

  const groups: MenuGroup[] = [
    {
      label: "Edit",
      items: [
        { action: "duplicate", label: "Duplicate", icon: Copy01Icon, disabled: !hasSelection },
        { action: "delete", label: "Delete", icon: Delete02Icon, className: "text-red-700 hover:bg-red-50", disabled: !hasSelection },
      ],
    },
    {
      label: "Lock",
      items: hasLockedElements
        ? [{ action: "unlock", label: "Unlock elements", icon: SquareUnlock01Icon, className: "text-emerald-700", disabled: !hasSelection }]
        : [{ action: "lock", label: "Lock elements", icon: LockIcon, className: "text-amber-700", disabled: !hasSelection }],
    },
    {
      label: "Layer",
      items: [
        { action: "bring-to-front", label: "Bring to front", icon: ArrowUp01Icon, disabled: !hasSelection },
        { action: "send-to-back", label: "Send to back", icon: ArrowDown01Icon, disabled: !hasSelection },
      ],
    },
    {
      label: "Review",
      items: [
        { action: "add-comment", label: "Add comment", icon: Comment01Icon, disabled: !hasSelection },
        { action: "add-reaction", label: "Add reaction", icon: HappyIcon, disabled: !hasSelection },
      ],
    },
    {
      label: "Priority",
      items: (["low", "medium", "high", "critical"] as CanvasReviewPriority[]).map((p) => ({
        action: `set-priority-${p}` as CanvasContextMenuAction,
        label: `${p.charAt(0).toUpperCase() + p.slice(1)} priority`,
        icon: ArrowUp01Icon,
        className: PRIORITY_COLORS[p],
        disabled: !hasSelection,
      })),
    },
  ];

  // Adjust position so menu doesn't overflow viewport
  const menuStyle: React.CSSProperties = {
    position: "fixed",
    left: Math.min(position.x, window.innerWidth - 220),
    top: Math.min(position.y, window.innerHeight - 400),
    zIndex: 9999,
  };

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Canvas context menu"
      className="min-w-[200px] overflow-hidden rounded-xl border border-zinc-200/80 bg-white/95 py-1 shadow-2xl backdrop-blur-lg"
      style={menuStyle}
    >
      {groups.map((group, gi) => (
        <div key={group.label}>
          {gi > 0 ? <div className="my-1 h-px bg-zinc-200" aria-hidden="true" /> : null}
          <p className="px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-400">
            {group.label}
          </p>
          {group.items.map((item) => (
            <button
              key={item.action}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => handleAction(item.action)}
              className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs transition-colors hover:bg-zinc-100 disabled:opacity-40 disabled:hover:bg-transparent ${item.className ?? "text-zinc-800"}`}
            >
              <HugeiconsIcon icon={item.icon} size={14} />
              {item.label}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
