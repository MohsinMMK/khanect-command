import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CanvasToolbar } from "./CanvasToolbar";
import type { ComponentProps } from "react";

type CanvasToolbarProps = ComponentProps<typeof CanvasToolbar>;

function setup(overrides: Partial<CanvasToolbarProps> = {}) {
  const props: CanvasToolbarProps = {
    activeTool: "select",
    onToolChange: vi.fn(),
    onDeleteSelected: vi.fn(),
    onClearCanvas: vi.fn(),
    onExport: vi.fn(),
    onCreateStickyNote: vi.fn(),
    onCreateSection: vi.fn(),
    onCreateFrame: vi.fn(),
    onOpenBoardMenu: vi.fn(),
    ...overrides,
  };

  return { ...render(<CanvasToolbar {...props} />), props };
}

describe("CanvasToolbar", () => {
  it("exposes single toolbar landmark and active tool state", () => {
    setup({ activeTool: "arrow" });

    expect(screen.getByLabelText("Canvas toolbar")).toBeInTheDocument();
    expect(screen.getByRole("toolbar", { name: "Canvas toolbar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Arrow" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Select" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Sticky Note" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export PNG" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export SVG" })).toBeInTheDocument();
  });

  it("calls tool and quick-create callbacks from accessible buttons", async () => {
    const user = userEvent.setup();
    const { props } = setup();

    await user.click(screen.getByRole("button", { name: "Text" }));
    await user.click(screen.getByRole("button", { name: "Sticky Note" }));
    await user.click(screen.getByRole("button", { name: "Section" }));
    await user.click(screen.getByRole("button", { name: "Frame" }));

    expect(props.onToolChange).toHaveBeenCalledWith("text");
    expect(props.onCreateStickyNote).toHaveBeenCalledTimes(1);
    expect(props.onCreateSection).toHaveBeenCalledTimes(1);
    expect(props.onCreateFrame).toHaveBeenCalledTimes(1);
  });

  it("calls edit, lock, and export callbacks", async () => {
    const user = userEvent.setup();
    const { props } = setup({ onLockSelected: vi.fn() });

    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Lock" }));
    await user.click(screen.getByRole("button", { name: "Export PNG" }));
    await user.click(screen.getByRole("button", { name: "Export SVG" }));

    expect(props.onDeleteSelected).toHaveBeenCalledTimes(1);
    expect(props.onLockSelected).toHaveBeenCalledTimes(1);
    expect(props.onExport).toHaveBeenNthCalledWith(1, "png");
    expect(props.onExport).toHaveBeenNthCalledWith(2, "svg");
  });
});
