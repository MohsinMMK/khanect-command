import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CanvasInspector } from "./CanvasInspector";
import type { CanvasEvidenceRef, CanvasSelectedElement } from "./canvasTypes";

const selectedElement: CanvasSelectedElement = {
  id: "ai-card-1",
  type: "text",
  text: "AI action item",
  customData: {
    khanect: {
      source: "canvas_artifact",
      evidenceRefs: [
        {
          type: "transcript_segment",
          id: "seg-7",
          meetingId: "meeting-1",
          label: "Decision segment",
          snippet: "Ship canvas tests this week.",
        },
      ],
      review: {
        votes: 2,
        comments: ["Needs owner"],
        annotations: ["Link to transcript"],
      },
    },
  },
};

describe("CanvasInspector", () => {
  it("renders collapsed board context by default without selection", () => {
    render(<CanvasInspector meeting={{ id: "meeting-1", title: "Weekly planning", status: "live" }} saveState="saved" version={4} />);

    expect(screen.getByLabelText("Canvas inspector placeholder")).toHaveTextContent("Inspector");
    expect(screen.getByRole("button", { name: "Open" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Board context" })).not.toBeInTheDocument();
  });

  it("opens board context when requested and shows default sections", async () => {
    const user = userEvent.setup();
    render(<CanvasInspector meeting={{ id: "meeting-1", title: "Weekly planning", status: "live" }} saveState="saved" version={4} />);

    await user.click(screen.getByRole("button", { name: "Open" }));

    expect(screen.getByRole("heading", { name: "Board context" })).toBeInTheDocument();
    expect(screen.getByLabelText("No selection inspector state")).toHaveTextContent("Nothing selected");
    expect(screen.getByLabelText("Scene inspector section")).toHaveTextContent("Saved scene v4");
    expect(screen.getByLabelText("Source inspector section")).toHaveTextContent("Weekly planning");
    expect(screen.getByLabelText("Status inspector section")).toHaveTextContent("Meeting live");
  });

  it("opens selected-object context with linked evidence and regenerate control", async () => {
    const user = userEvent.setup();
    const onOpenEvidence = vi.fn<(ref: CanvasEvidenceRef) => void>();
    const onRegenerateSelected = vi.fn();

    render(
      <CanvasInspector
        selectedElements={[selectedElement]}
        onOpenEvidence={onOpenEvidence}
        onRegenerateSelected={onRegenerateSelected}
        regenerationMessage="Regeneration queued"
      />,
    );

    expect(screen.getByRole("heading", { name: "Object context" })).toBeInTheDocument();
    expect(screen.getByLabelText("Selected evidence inspector section")).toHaveTextContent("1 selected object");
    expect(screen.getByText("Decision segment")).toBeInTheDocument();
    expect(screen.getByText("Ship canvas tests this week.")).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "" })).toHaveTextContent("Regeneration queued");

    await user.click(screen.getByRole("button", { name: "Regenerate from linked context" }));
    await user.click(screen.getByRole("button", { name: "Open transcript source" }));

    expect(onRegenerateSelected).toHaveBeenCalledTimes(1);
    expect(onOpenEvidence).toHaveBeenCalledWith(expect.objectContaining({ id: "seg-7", type: "transcript_segment" }));
  });

  it("calls review comment, annotation, and vote callbacks", async () => {
    const user = userEvent.setup();
    const onAddComment = vi.fn();
    const onAddAnnotation = vi.fn();
    const onVotePriority = vi.fn();

    render(
      <CanvasInspector
        selectedElements={[selectedElement]}
        onAddComment={onAddComment}
        onAddAnnotation={onAddAnnotation}
        onVotePriority={onVotePriority}
      />,
    );

    await user.clear(screen.getByRole("textbox", { name: "Selected object comment" }));
    await user.type(screen.getByRole("textbox", { name: "Selected object comment" }), "Approve flow");
    await user.click(screen.getByRole("button", { name: "Add comment" }));

    await user.clear(screen.getByRole("textbox", { name: "Selected object annotation" }));
    await user.type(screen.getByRole("textbox", { name: "Selected object annotation" }), "Needs transcript pin");
    await user.click(screen.getByRole("button", { name: "Add annotation" }));

    await user.selectOptions(screen.getByRole("combobox", { name: "Selected object priority" }), "high");
    await user.click(screen.getByRole("button", { name: "Vote up" }));
    await user.click(screen.getByRole("button", { name: "Vote down" }));

    expect(onAddComment).toHaveBeenCalledWith("Approve flow");
    expect(onAddAnnotation).toHaveBeenCalledWith("Needs transcript pin");
    expect(onVotePriority).toHaveBeenNthCalledWith(1, 1, "high");
    expect(onVotePriority).toHaveBeenNthCalledWith(2, -1, "high");
  });
});
