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
  it("exposes toolbar landmarks and active tool state", () => {
    setup({ activeTool: "arrow" });

    expect(screen.getByLabelText("Canvas toolbar")).toBeInTheDocument();
    expect(screen.getByRole("toolbar", { name: "Khanect Canvas drawing tools" })).toBeInTheDocument();
    expect(screen.getByRole("toolbar", { name: "Khanect Canvas quick create actions" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use Arrow tool (7)" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Use Select tool (V)" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("Active · 7")).toBeInTheDocument();
  });

  it("calls tool and quick-create callbacks from accessible buttons", async () => {
    const user = userEvent.setup();
    const { props } = setup();

    await user.click(screen.getByRole("button", { name: "Use Text tool (8)" }));
    await user.click(screen.getByRole("button", { name: "Add sticky note" }));
    await user.click(screen.getByRole("button", { name: "Add section" }));
    await user.click(screen.getByRole("button", { name: "Add frame" }));

    expect(props.onToolChange).toHaveBeenCalledWith("text");
    expect(props.onCreateStickyNote).toHaveBeenCalledTimes(1);
    expect(props.onCreateSection).toHaveBeenCalledTimes(1);
    expect(props.onCreateFrame).toHaveBeenCalledTimes(1);
  });

  it("calls board, edit, and export callbacks", async () => {
    const user = userEvent.setup();
    const { props } = setup();

    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Clear" }));
    await user.click(screen.getByRole("button", { name: "More" }));
    await user.click(screen.getByRole("button", { name: "PNG" }));
    await user.click(screen.getByRole("button", { name: "SVG" }));

    expect(props.onDeleteSelected).toHaveBeenCalledTimes(1);
    expect(props.onClearCanvas).toHaveBeenCalledTimes(1);
    expect(props.onOpenBoardMenu).toHaveBeenCalledTimes(1);
    expect(props.onExport).toHaveBeenNthCalledWith(1, "png");
    expect(props.onExport).toHaveBeenNthCalledWith(2, "svg");
  });
});
