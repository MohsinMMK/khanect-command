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

  it("renders prototype toolbar controls for required Phase 22 tools", () => {
    render(<KhanectCanvasWorkspace />);

    expect(screen.getByLabelText("Canvas toolbar")).toHaveTextContent("Shell tools");
    expect(screen.getByRole("toolbar", { name: "Khanect Canvas prototype tools" })).toHaveTextContent("Select");
    expect(screen.getByRole("toolbar", { name: "Khanect Canvas prototype tools" })).toHaveTextContent("Shape");
    expect(screen.getByRole("toolbar", { name: "Khanect Canvas prototype tools" })).toHaveTextContent("Text");
    expect(screen.getByRole("toolbar", { name: "Khanect Canvas prototype tools" })).toHaveTextContent("Arrow");
    expect(screen.getByRole("toolbar", { name: "Khanect Canvas prototype tools" })).toHaveTextContent("Hand");
  });

  it("renders collapsible inspector placeholders for later canvas phases", () => {
    render(<KhanectCanvasWorkspace />);

    expect(screen.getByLabelText("Canvas inspector placeholder")).toHaveTextContent("Source and status");
    expect(screen.getByLabelText("Scene inspector section")).toHaveTextContent("Unsaved local draft");
    expect(screen.getByLabelText("Source inspector section")).toHaveTextContent("No meeting selected");
    expect(screen.getByLabelText("Export inspector section")).toHaveTextContent("PNG, SVG, PPTX, and docs export");
    expect(screen.getByLabelText("Status inspector section")).toHaveTextContent("Prototype shell");
    expect(screen.getByRole("button", { name: "Collapse" })).toBeInTheDocument();
  });

  it("renders meeting-aware source context", () => {
    render(<KhanectCanvasWorkspace meeting={{ id: "meeting-1", title: "Beta Readiness", status: "active" }} />);

    expect(screen.getByText("Meeting canvas")).toBeInTheDocument();
    expect(screen.getByText("Opened from Beta Readiness")).toBeInTheDocument();
    expect(screen.getByLabelText("Source inspector section")).toHaveTextContent("Beta Readiness");
    expect(screen.getByLabelText("Status inspector section")).toHaveTextContent("Meeting active");
  });

  it("renders honest desktop-first warning for smaller screens", () => {
    render(<KhanectCanvasWorkspace />);

    expect(screen.getByLabelText("Desktop-first canvas notice")).toHaveTextContent("Desktop canvas first");
    expect(screen.getByLabelText("Desktop-first canvas notice")).toHaveTextContent(/Mobile and tablet screens open for review/);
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
