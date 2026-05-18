import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { KhanectCanvasWorkspace } from "./KhanectCanvasWorkspace";

vi.mock("./CanvasEngineHost", () => ({
  CanvasEngineHost: () => <div data-testid="canvas-engine-host">Mock canvas engine</div>,
}));

describe("KhanectCanvasWorkspace", () => {
  it("renders Khanect Canvas blank workspace shell", () => {
    render(<KhanectCanvasWorkspace />);

    expect(screen.getByRole("main", { name: "Khanect Canvas workspace" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Khanect Canvas" })).toBeInTheDocument();
    expect(screen.getByText("Blank canvas")).toBeInTheDocument();
    expect(screen.getByText(/Start drawing with select, shape, text, arrow, or hand/)).toBeInTheDocument();
    expect(screen.getByTestId("canvas-engine-host")).toBeInTheDocument();
  });

  it("renders toolbar and inspector placeholders for later canvas phases", () => {
    render(<KhanectCanvasWorkspace />);

    expect(screen.getByLabelText("Canvas toolbar")).toHaveTextContent("Select");
    expect(screen.getByLabelText("Canvas toolbar")).toHaveTextContent("Shape");
    expect(screen.getByLabelText("Canvas toolbar")).toHaveTextContent("Text");
    expect(screen.getByLabelText("Canvas toolbar")).toHaveTextContent("Arrow");
    expect(screen.getByLabelText("Canvas toolbar")).toHaveTextContent("Hand");
    expect(screen.getByLabelText("Canvas inspector placeholder")).toHaveTextContent("Source and status");
    expect(screen.getByText("Meeting link pending")).toBeInTheDocument();
  });

  it("calls shell navigation handlers", async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    const onOpenMeetings = vi.fn();

    render(<KhanectCanvasWorkspace onBack={onBack} onOpenMeetings={onOpenMeetings} />);

    await user.click(screen.getByRole("button", { name: /Command/ }));
    await user.click(screen.getByRole("button", { name: "Open Meetings" }));

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onOpenMeetings).toHaveBeenCalledTimes(1);
  });
});
