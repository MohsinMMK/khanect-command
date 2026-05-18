import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./main";

const apiMocks = vi.hoisted(() => ({
  createMeeting: vi.fn(),
  createWorkspace: vi.fn(),
  deleteAiProvider: vi.fn(),
  getAiProviderSettings: vi.fn(),
  getCsrf: vi.fn(),
  getHealth: vi.fn(),
  getSession: vi.fn(),
  listMeetings: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  saveAiProviderSettings: vi.fn(),
  switchWorkspace: vi.fn(),
  testAiProvider: vi.fn(),
}));

vi.mock("./api", () => ({
  ...apiMocks,
}));

vi.mock("./canvas", () => ({
  KhanectCanvasWorkspace: ({ meeting, onBack, onOpenMeetings }: { meeting?: { title: string }; onBack?: () => void; onOpenMeetings?: () => void }) => (
    <main aria-label="Khanect Canvas workspace">
      <h1>Khanect Canvas</h1>
      <p>{meeting ? `Mock Khanect Canvas shell for ${meeting.title}.` : "Mock Khanect Canvas shell, no meeting required."}</p>
      <button type="button" onClick={onBack}>Back to Command</button>
      <button type="button" onClick={onOpenMeetings}>Open Meetings</button>
    </main>
  ),
}));

function mockAuthenticatedSession() {
  apiMocks.getCsrf.mockResolvedValue({ ok: true });
  apiMocks.getHealth.mockResolvedValue({ service: "web-test", status: "ok", dependencies: {} });
  apiMocks.getSession.mockResolvedValue({
    authenticated: true,
    user: { id: 1, username: "beta", email: "beta@example.com" },
    active_workspace: {
      id: "workspace-1",
      name: "Demo Workspace",
      slug: "demo-workspace",
      ai_provider: "local_extractive",
      ai_model: "local",
      role: "owner",
      created_at: "2026-05-18T00:00:00Z",
      updated_at: "2026-05-18T00:00:00Z",
    },
    workspaces: [
      {
        id: "workspace-1",
        name: "Demo Workspace",
        slug: "demo-workspace",
        ai_provider: "local_extractive",
        ai_model: "local",
        role: "owner",
        created_at: "2026-05-18T00:00:00Z",
        updated_at: "2026-05-18T00:00:00Z",
      },
    ],
  });
  apiMocks.listMeetings.mockResolvedValue([]);
  apiMocks.getAiProviderSettings.mockResolvedValue({
    workspace: {
      id: "workspace-1",
      name: "Demo Workspace",
      slug: "demo-workspace",
      ai_provider: "local_extractive",
      ai_model: "local",
      role: "owner",
      created_at: "2026-05-18T00:00:00Z",
      updated_at: "2026-05-18T00:00:00Z",
    },
    provider: "local_extractive",
    model: "local",
    openai_enabled: false,
    model_choices: ["local"],
    credential: null,
  });
}

describe("App canvas navigation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthenticatedSession();
    window.history.pushState(null, "", "/");
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  });

  it("renders Canvas route from hash without requiring a selected meeting", async () => {
    window.history.pushState(null, "", "/#/canvas");

    render(<App />);

    expect(await screen.findByRole("main", { name: "Khanect Canvas workspace" })).toBeInTheDocument();
    expect(screen.getByText("Mock Khanect Canvas shell, no meeting required.")).toBeInTheDocument();
    expect(apiMocks.getSession).toHaveBeenCalledTimes(1);
  });

  it("opens Canvas from authenticated global nav", async () => {
    const user = userEvent.setup();
    render(<App />);

    const canvasNav = await screen.findByRole("button", { name: "Canvas" });
    await user.click(canvasNav);

    await waitFor(() => expect(screen.getByRole("main", { name: "Khanect Canvas workspace" })).toBeInTheDocument());
    expect(window.location.hash).toBe("#/canvas");
  });
});
