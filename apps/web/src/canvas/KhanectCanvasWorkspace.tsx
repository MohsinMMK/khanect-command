import { type ChangeEvent, type ClipboardEvent, type DragEvent, useEffect, useMemo, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft02Icon } from "@hugeicons/core-free-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { CanvasEngineHost } from "./CanvasEngineHost";
import { CanvasInspector } from "./CanvasInspector";
import { CanvasMobileNotice } from "./CanvasMobileNotice";
import { CanvasToolbar } from "./CanvasToolbar";
import { convertAiSceneToCanvasScene, mergeAiSceneIntoCanvas } from "./aiSceneToCanvas";
import { buildLibraryScene, filterCanvasLibraryItems } from "./libraryCatalog";
import type { CanvasLibraryItem } from "./libraryCatalog";
import { deriveMermaidSourceState } from "./mermaidSource";
import { CANVAS_TEMPLATES, buildTemplateScene } from "./canvasTemplates";
import type { CanvasTemplateId } from "./canvasTemplates";
import { autoLayoutCanvasScene, tidyCanvasScene } from "./smartLayout";
import { addReviewAnnotationToScene, addReviewCommentToScene, buildSectionWidgetScene, buildStickyNoteScene, clusterStickyNotes, SECTION_WIDGETS, setReviewVotePriority } from "./reviewWidgets";
import type { CanvasReviewPriority, SectionWidgetType } from "./reviewWidgets";
import { convertMermaidToCanvasScene, mergeMermaidSceneIntoCanvas } from "./mermaidToCanvas";
import { buildNamedFrameScene, buildSlidesMarkdown, buildTechnicalMarkdown, triggerTextDownload } from "./canvasExports";
import { useCanvasScenePersistence } from "./useCanvasScenePersistence";
import type { CanvasSceneJson } from "../api";
import type { CanvasEngineCommand, CanvasEngineCommandRequest, CanvasEngineStatus, CanvasEvidenceRef, CanvasExportFormat, CanvasExportStatus, CanvasMeetingContext, CanvasSaveState, CanvasSelectedElement, CanvasToolId, CanvasVisualExportFormat } from "./canvasTypes";

interface KhanectCanvasWorkspaceProps {
  meeting?: CanvasMeetingContext;
  onBack?: () => void;
  onOpenMeetings?: () => void;
}

type CanvasPanelId = "starter" | "frames" | "layout" | "library" | "review" | "templates" | "mermaid" | "ai";

function statusLabel(status: CanvasEngineStatus) {
  if (status === "ready") return "Canvas ready";
  if (status === "error") return "Canvas unavailable";
  return "Loading engine";
}

function saveLabel(state: CanvasSaveState) {
  if (state === "loading") return "Loading saved scene";
  if (state === "saving") return "Saving scene";
  if (state === "saved") return "Scene saved";
  if (state === "failed") return "Save failed";
  if (state === "conflict") return "Save conflict";
  return "Local only";
}

function exportLabel(status: CanvasExportStatus) {
  if (status.state === "exporting") return `Exporting ${status.format.toUpperCase()}`;
  if (status.state === "success") return status.message;
  if (status.state === "unavailable") return status.message;
  if (status.state === "error") return status.message;
  return "PNG/SVG export smoke ready";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function evidenceRefsForSelectedElement(element: CanvasSelectedElement): CanvasEvidenceRef[] {
  const khanect = isRecord(element.customData?.khanect) ? element.customData.khanect : null;
  const refs = khanect && Array.isArray(khanect.evidenceRefs) ? khanect.evidenceRefs : [];
  return refs.filter(isRecord).map((ref) => ({
    type: typeof ref.type === "string" ? ref.type : "unknown",
    id: typeof ref.id === "string" ? ref.id : undefined,
    meetingId: typeof ref.meetingId === "string" ? ref.meetingId : undefined,
    label: typeof ref.label === "string" ? ref.label : undefined,
    snippet: typeof ref.snippet === "string" ? ref.snippet : undefined,
    status: typeof ref.status === "string" ? ref.status : undefined,
  }));
}

function isGeneratedSelectedElement(element: CanvasSelectedElement): boolean {
  const khanect = isRecord(element.customData?.khanect) ? element.customData.khanect : null;
  return khanect?.source === "canvas_artifact" || khanect?.source === "ai_scene";
}

function boundedRegeneratedText(refs: CanvasEvidenceRef[]): string {
  const snippet = refs.map((ref) => ref.snippet || ref.label || ref.id || "").find((value) => value.trim())?.trim() ?? "Linked evidence";
  return `Evidence refresh: ${snippet.slice(0, 180)}`;
}

export function KhanectCanvasWorkspace({ meeting, onBack, onOpenMeetings }: KhanectCanvasWorkspaceProps) {
  const [engineStatus, setEngineStatus] = useState<CanvasEngineStatus>("loading");
  const [activeTool, setActiveTool] = useState<CanvasToolId>("select");
  const [command, setCommand] = useState<CanvasEngineCommandRequest | null>(null);
  const [exportRequest, setExportRequest] = useState<{ id: number; format: CanvasVisualExportFormat } | null>(null);
  const [exportStatus, setExportStatus] = useState<CanvasExportStatus>({ state: "idle" });
  const [selectedElements, setSelectedElements] = useState<CanvasSelectedElement[]>([]);
  const [evidenceMessage, setEvidenceMessage] = useState("");
  const [regenerationMessage, setRegenerationMessage] = useState("");
  const [imageIngestionMessage, setImageIngestionMessage] = useState("");
  const [libraryQuery, setLibraryQuery] = useState("");
  const [libraryMessage, setLibraryMessage] = useState("");
  const [layoutMessage, setLayoutMessage] = useState("");
  const [templateMessage, setTemplateMessage] = useState("");
  const [stickyText, setStickyText] = useState("Follow up with owner on open question");
  const [reviewMessage, setReviewMessage] = useState("");
  const [frameName, setFrameName] = useState("Beta readiness frame");
  const [frameMessage, setFrameMessage] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activePanel, setActivePanel] = useState<CanvasPanelId | null>("starter");
  const [mermaidRenderMessage, setMermaidRenderMessage] = useState("");
  const [aiSceneText, setAiSceneText] = useState(`{
  "title": "Action plan",
  "elements": [
    { "id": "goal", "type": "rectangle", "x": 120, "y": 120, "text": "Goal" },
    { "id": "next", "type": "arrow", "x": 320, "y": 156, "width": 120, "height": 0, "label": "next" },
    { "id": "owner", "type": "ellipse", "x": 470, "y": 120, "text": "Owner" }
  ]
}`);
  const [aiSceneRenderMessage, setAiSceneRenderMessage] = useState("");
  const latestSceneRef = useRef<CanvasSceneJson | null>(null);
  const persistence = useCanvasScenePersistence(meeting?.id);
  const statusTone = useMemo(() => (engineStatus === "ready" ? "default" : "secondary"), [engineStatus]);
  const saveTone = useMemo(() => (persistence.saveState === "failed" || persistence.saveState === "conflict" ? "destructive" : "secondary"), [persistence.saveState]);
  const exportTone = useMemo(() => (exportStatus.state === "error" || exportStatus.state === "unavailable" ? "destructive" : "secondary"), [exportStatus.state]);
  const sourceLabel = meeting ? "Meeting canvas" : "Standalone workspace";
  const sourceDescription = meeting ? `Opened from ${meeting.title}` : "No meeting selected";
  const mermaidSource = deriveMermaidSourceState({
    sourceType: persistence.scene?.source_type,
    sourceText: persistence.scene?.source_text,
    sceneJson: persistence.scene?.scene_json,
  });
  const canRenderEngine = !meeting || persistence.saveState !== "loading";
  const libraryItems = useMemo(() => filterCanvasLibraryItems(libraryQuery), [libraryQuery]);

  useEffect(() => {
    latestSceneRef.current = persistence.scene?.scene_json ?? null;
  }, [persistence.scene?.scene_json]);

  const requestCommand = (type: CanvasEngineCommand) => {
    setCommand({ id: Date.now(), type });
  };

  const requestClear = () => {
    const confirmed = window.confirm("Clear this Khanect Canvas? This removes all objects from the scene and saves the empty canvas.");
    if (confirmed) requestCommand("clear");
  };

  const requestExport = (format: CanvasExportFormat) => {
    if (format === "slides") {
      const result = buildSlidesMarkdown(latestSceneRef.current ?? persistence.scene?.scene_json, meeting);
      if (!result.ok) {
        setExportStatus({ state: "unavailable", format, message: result.message });
        return;
      }
      try {
        triggerTextDownload(result.markdown, result.filename);
        setExportStatus({ state: "success", format, message: `Slides export started for ${result.frameCount} frame${result.frameCount === 1 ? "" : "s"}. PPTX binary is not available in this local build.` });
      } catch (error) {
        setExportStatus({ state: "error", format, message: error instanceof Error ? error.message : "Slides export failed." });
      }
      return;
    }

    if (format === "markdown") {
      try {
        const result = buildTechnicalMarkdown({ scene: latestSceneRef.current ?? persistence.scene?.scene_json, meeting, sourceType: persistence.scene?.source_type, sourceText: persistence.scene?.source_text, version: persistence.scene?.version });
        triggerTextDownload(result.markdown, result.filename);
        setExportStatus({ state: "success", format, message: "Technical Markdown export started. Source sync warnings included where needed." });
      } catch (error) {
        setExportStatus({ state: "error", format, message: error instanceof Error ? error.message : "Technical Markdown export failed." });
      }
      return;
    }

    setExportRequest({ id: Date.now(), format });
  };

  const openEvidenceRef = (ref: CanvasEvidenceRef) => {
    if (ref.type !== "transcript_segment" || !ref.id) {
      setEvidenceMessage("Evidence source cannot be opened from Canvas yet.");
      return;
    }

    try {
      window.sessionStorage.setItem("khanect.transcriptEvidenceTarget", JSON.stringify({ meetingId: ref.meetingId ?? meeting?.id, segmentId: ref.id }));
    } catch {
      // Non-fatal: navigation still opens meetings; highlight may be unavailable.
    }
    setEvidenceMessage(`Opening transcript source ${ref.id}.`);
    onOpenMeetings?.();
  };

  const requestRegenerateSelected = () => {
    const currentScene = latestSceneRef.current ?? persistence.scene?.scene_json;
    const sceneElements = Array.isArray(currentScene?.elements) ? currentScene.elements : [];
    if (!currentScene || sceneElements.length === 0) {
      setRegenerationMessage("Regeneration unavailable until canvas scene loads.");
      return;
    }

    const targets = selectedElements.filter(isGeneratedSelectedElement).slice(0, 5);
    if (targets.length === 0) {
      setRegenerationMessage("Select generated canvas objects with linked evidence before regenerating.");
      return;
    }

    const targetText = new Map<string, string>();
    for (const target of targets) {
      const refs = evidenceRefsForSelectedElement(target).filter((ref) => ref.status !== "missing" && (ref.snippet || ref.label || ref.id));
      if (refs.length) targetText.set(target.id, boundedRegeneratedText(refs));
    }

    if (targetText.size === 0) {
      setRegenerationMessage("Selected generated objects have no valid linked context to regenerate from.");
      return;
    }

    let changed = false;
    const targetIds = new Set(targetText.keys());
    const nextElements = sceneElements.map((element) => {
      if (!isRecord(element) || typeof element.id !== "string") return element;
      const text = targetText.get(element.id) ?? targetText.get(element.id.replace(/-label$/, ""));
      const siblingText = targetText.get(`${element.id.replace(/-label$/, "")}`);
      const replacement = text ?? (targetIds.has(element.id.replace(/-label$/, "")) ? siblingText : undefined);
      if (!replacement || element.type !== "text") return element;
      changed = true;
      return {
        ...element,
        text: replacement,
        originalText: replacement,
        version: typeof element.version === "number" ? element.version + 1 : 1,
      };
    });

    if (!changed) {
      setRegenerationMessage("Linked context found, but selected objects have no editable text labels to update.");
      return;
    }

    const nextScene = { ...currentScene, elements: nextElements };
    latestSceneRef.current = nextScene;
    setRegenerationMessage(`Regenerated ${targetText.size} selected object${targetText.size === 1 ? "" : "s"} from linked context.`);
    setCommand({ id: Date.now(), type: "replace-scene", scene: nextScene });
    persistence.scheduleSave(nextScene);
  };

  const requestImageAdd = (files: FileList | File[] | null | undefined, source: "upload" | "paste" | "drop") => {
    const fileArray = Array.from(files ?? []);
    const imageFile = fileArray.find((file) => file.type.startsWith("image/"));
    if (!imageFile) {
      setImageIngestionMessage(source === "paste" ? "No supported image file found on clipboard." : "No supported image file found. Use PNG, JPEG, WebP, GIF, or SVG.");
      return;
    }

    setImageIngestionMessage(`Adding ${imageFile.name || "image"} from ${source}…`);
    setCommand({ id: Date.now(), type: "add-image-file", file: imageFile });
  };

  const requestImageUpload = (event: ChangeEvent<HTMLInputElement>) => {
    requestImageAdd(event.target.files, "upload");
    event.target.value = "";
  };

  const handleCanvasPaste = (event: ClipboardEvent<HTMLElement>) => {
    const files = Array.from(event.clipboardData.files);
    if (!files.some((file) => file.type.startsWith("image/"))) return;
    event.preventDefault();
    requestImageAdd(files, "paste");
  };

  const handleCanvasDrop = (event: DragEvent<HTMLElement>) => {
    const files = Array.from(event.dataTransfer.files);
    if (files.length === 0) return;
    event.preventDefault();
    event.stopPropagation();
    requestImageAdd(files, "drop");
  };

  const applySmartLayout = (operation: "left-to-right" | "top-down" | "tidy") => {
    if (!canRenderEngine) {
      setLayoutMessage("Smart layout waits for saved scene load.");
      return;
    }

    const currentScene = latestSceneRef.current ?? persistence.scene?.scene_json;
    const result = operation === "tidy" ? tidyCanvasScene(currentScene) : autoLayoutCanvasScene(currentScene, operation);
    setLayoutMessage(result.message);
    if (!result.changed) return;
    latestSceneRef.current = result.scene;
    setCommand({ id: Date.now(), type: "replace-scene", scene: result.scene });
    persistence.scheduleSave(result.scene);
  };

  const requestTemplateInsert = (templateId: CanvasTemplateId) => {
    if (!canRenderEngine) {
      setTemplateMessage("Template insert waits for saved scene load.");
      return;
    }

    const currentCount = Array.isArray(latestSceneRef.current?.elements) ? latestSceneRef.current.elements.length : 0;
    const offset = (currentCount % 5) * 28;
    const nextScene = buildTemplateScene(templateId, latestSceneRef.current ?? persistence.scene?.scene_json, offset, offset);
    latestSceneRef.current = nextScene;
    const template = CANVAS_TEMPLATES.find((item) => item.id === templateId);
    setTemplateMessage(`Inserted ${template?.label ?? templateId} template.`);
    setCommand({ id: Date.now(), type: "replace-scene", scene: nextScene });
    persistence.scheduleSave(nextScene);
  };

  const requestNamedFrame = () => {
    if (!canRenderEngine) {
      setFrameMessage("Named frames wait for saved scene load.");
      return;
    }
    const currentCount = Array.isArray(latestSceneRef.current?.elements) ? latestSceneRef.current.elements.length : 0;
    const offset = (currentCount % 5) * 36;
    const nextScene = buildNamedFrameScene(latestSceneRef.current ?? persistence.scene?.scene_json, frameName, 120 + offset, 120 + offset);
    latestSceneRef.current = nextScene;
    setFrameMessage(`Added named frame “${frameName.trim() || "Canvas frame"}”.`);
    setCommand({ id: Date.now(), type: "replace-scene", scene: nextScene });
    persistence.scheduleSave(nextScene);
  };

  const requestStickyNote = () => {
    if (!canRenderEngine) {
      setReviewMessage("Sticky notes wait for saved scene load.");
      return;
    }
    const currentCount = Array.isArray(latestSceneRef.current?.elements) ? latestSceneRef.current.elements.length : 0;
    const offset = (currentCount % 6) * 26;
    const nextScene = buildStickyNoteScene(stickyText, latestSceneRef.current ?? persistence.scene?.scene_json, 180 + offset, 180 + offset);
    latestSceneRef.current = nextScene;
    setReviewMessage("Added sticky note.");
    setCommand({ id: Date.now(), type: "replace-scene", scene: nextScene });
    persistence.scheduleSave(nextScene);
  };

  const requestSectionWidget = (type: SectionWidgetType) => {
    if (!canRenderEngine) {
      setReviewMessage("Section widgets wait for saved scene load.");
      return;
    }
    const currentCount = Array.isArray(latestSceneRef.current?.elements) ? latestSceneRef.current.elements.length : 0;
    const offset = (currentCount % 4) * 32;
    const nextScene = buildSectionWidgetScene(type, latestSceneRef.current ?? persistence.scene?.scene_json, 220 + offset, 220 + offset);
    latestSceneRef.current = nextScene;
    const label = SECTION_WIDGETS.find((item) => item.type === type)?.label ?? type;
    setReviewMessage(`Added ${label} section widget.`);
    setCommand({ id: Date.now(), type: "replace-scene", scene: nextScene });
    persistence.scheduleSave(nextScene);
  };

  const requestClusterStickies = () => {
    const currentScene = latestSceneRef.current ?? persistence.scene?.scene_json;
    const result = clusterStickyNotes(currentScene);
    latestSceneRef.current = result.scene;
    const total = Object.values(result.counts).reduce((sum, count) => sum + count, 0);
    setReviewMessage(total ? `Clustered ${total} sticky note${total === 1 ? "" : "s"}: ${result.counts.decision} decisions, ${result.counts.risk} risks, ${result.counts.action} actions, ${result.counts.theme} themes, ${result.counts.open_question} open questions.` : "No sticky notes found to cluster.");
    setCommand({ id: Date.now(), type: "replace-scene", scene: result.scene });
    persistence.scheduleSave(result.scene);
  };

  const applySelectedReview = (nextScene: CanvasSceneJson, message: string) => {
    latestSceneRef.current = nextScene;
    setReviewMessage(message);
    setCommand({ id: Date.now(), type: "replace-scene", scene: nextScene });
    persistence.scheduleSave(nextScene);
  };

  const requestSelectedComment = (text: string) => applySelectedReview(addReviewCommentToScene(latestSceneRef.current ?? persistence.scene?.scene_json, selectedElements.map((element) => element.id), text), "Added comment to selected object.");
  const requestSelectedAnnotation = (text: string) => applySelectedReview(addReviewAnnotationToScene(latestSceneRef.current ?? persistence.scene?.scene_json, selectedElements.map((element) => element.id), text), "Added annotation to selected object.");
  const requestSelectedVotePriority = (voteDelta: number, priority?: CanvasReviewPriority) => applySelectedReview(setReviewVotePriority(latestSceneRef.current ?? persistence.scene?.scene_json, selectedElements.map((element) => element.id), voteDelta, priority), "Updated selected object votes/priority.");

  const requestLibraryInsert = (item: CanvasLibraryItem) => {
    if (!canRenderEngine) {
      setLibraryMessage("Library unavailable while saved scene loads.");
      return;
    }

    const currentCount = Array.isArray(latestSceneRef.current?.elements) ? latestSceneRef.current.elements.length : 0;
    const offset = (currentCount % 6) * 24;
    const nextScene = buildLibraryScene(item, latestSceneRef.current ?? persistence.scene?.scene_json, 140 + offset, 140 + offset);
    latestSceneRef.current = nextScene;
    setLibraryMessage(`Inserted ${item.label} library ${item.kind}.`);
    setCommand({ id: Date.now(), type: "replace-scene", scene: nextScene });
    persistence.scheduleSave(nextScene);
  };

  const requestMermaidRender = () => {
    const result = convertMermaidToCanvasScene(mermaidSource.source);
    if (!result.ok) {
      setMermaidRenderMessage(`Mermaid render failed safely: ${result.error}`);
      return;
    }

    const mergedScene = mergeMermaidSceneIntoCanvas(latestSceneRef.current ?? persistence.scene?.scene_json, result.scene);
    latestSceneRef.current = mergedScene;
    setMermaidRenderMessage(
      `Rendered ${result.nodeCount} nodes and ${result.edgeCount} connectors into editable canvas objects.${result.warnings.length ? ` ${result.warnings.length} unsupported line(s) skipped.` : ""}`,
    );
    setCommand({ id: Date.now(), type: "replace-scene", scene: mergedScene });
    persistence.scheduleSave(mergedScene);
  };

  const requestAiSceneRender = () => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(aiSceneText);
    } catch (error) {
      setAiSceneRenderMessage(`AI scene failed safely: ${error instanceof Error ? error.message : "Invalid JSON."}`);
      return;
    }

    const result = convertAiSceneToCanvasScene(parsed);
    if (!result.ok) {
      setAiSceneRenderMessage(`AI scene failed safely: ${result.error}`);
      return;
    }

    const mergedScene = mergeAiSceneIntoCanvas(latestSceneRef.current ?? persistence.scene?.scene_json, result.scene);
    latestSceneRef.current = mergedScene;
    setAiSceneRenderMessage(`Rendered ${result.elementCount} AI scene objects from ${result.title} into editable canvas objects.`);
    setCommand({ id: Date.now(), type: "replace-scene", scene: mergedScene });
    persistence.scheduleSave(mergedScene);
  };

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-50" aria-label="Khanect Canvas workspace">
      <div className="flex min-h-screen flex-col">
        <header className="flex min-h-16 flex-wrap items-center gap-3 border-b border-zinc-800 bg-zinc-950 px-4 md:px-5">
          <Button variant="outline" size="sm" onClick={onBack} className="border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800">
            <HugeiconsIcon icon={ArrowLeft02Icon} data-icon="inline-start" strokeWidth={1.5} />
            Command
          </Button>
          <Separator orientation="vertical" className="hidden min-h-7 bg-zinc-800 md:block" />
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900 font-heading text-xs font-semibold text-zinc-100">
              KC
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-zinc-500">{sourceLabel}</p>
              <h1 className="truncate font-heading text-lg font-semibold tracking-tight">Khanect Canvas</h1>
              <p className="truncate text-xs text-zinc-400">{sourceDescription}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={saveTone} className="font-mono text-[11px]">
              {saveLabel(persistence.saveState)}
            </Badge>
            <Badge variant={statusTone} className="font-mono text-[11px]">
              {statusLabel(engineStatus)}
            </Badge>
            <Badge variant={exportTone} className="hidden max-w-72 truncate font-mono text-[11px] md:inline-flex">
              {exportLabel(exportStatus)}
            </Badge>
            <Button variant="ghost" size="sm" onClick={onOpenMeetings} className="hidden text-zinc-300 hover:bg-zinc-900 hover:text-zinc-50 sm:inline-flex">
              Open Meetings
            </Button>
          </div>
        </header>

        <CanvasMobileNotice />

        <section className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[minmax(0,1fr)_auto]" aria-label="Canvas editor shell">
          <section
            className="relative order-1 min-h-[calc(100vh-9rem)] overflow-hidden bg-[#f8faf7] lg:min-h-0"
            aria-label="Blank Khanect Canvas surface"
            onPasteCapture={handleCanvasPaste}
            onDragOver={(event) => event.preventDefault()}
            onDropCapture={handleCanvasDrop}
          >
            <div className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(circle_at_1px_1px,rgba(15,23,42,0.14)_1px,transparent_0)] bg-[length:24px_24px]" aria-hidden="true" />
            <CanvasToolbar
              activeTool={activeTool}
              onToolChange={setActiveTool}
              onDeleteSelected={() => requestCommand("delete-selected")}
              onClearCanvas={requestClear}
              onExport={requestExport}
            />
            <div className="pointer-events-auto absolute left-4 top-4 z-20 flex max-w-[calc(100%-2rem)] gap-2 overflow-x-auto rounded-2xl border border-zinc-200/80 bg-white/90 p-2 text-zinc-900 shadow-lg backdrop-blur" aria-label="Canvas panel launcher">
              {[
                ["starter", "Start"],
                ["frames", "Frames"],
                ["templates", "Templates"],
                ["library", "Library"],
                ["review", "Review"],
                ["layout", "Layout"],
                ["mermaid", "Mermaid"],
                ["ai", "AI JSON"],
              ].map(([panel, label]) => (
                <Button key={panel} type="button" size="sm" variant={activePanel === panel ? "secondary" : "ghost"} aria-expanded={activePanel === panel} aria-controls={`canvas-panel-${panel}`} onClick={() => setActivePanel(activePanel === panel ? null : panel as CanvasPanelId)} className="shrink-0 rounded-xl text-xs">
                  {label}
                </Button>
              ))}
              <Button type="button" size="sm" variant="outline" onClick={() => setActivePanel(null)} className="shrink-0 rounded-xl text-xs">
                Inspector
              </Button>
            </div>
            <div className="pointer-events-none absolute bottom-4 right-4 z-20 rounded-2xl border border-zinc-200/80 bg-white/90 p-2 text-xs text-zinc-700 shadow-lg backdrop-blur" aria-label="Canvas zoom and navigation controls">
              <div className="flex items-center gap-2">
                <Button type="button" size="sm" variant="ghost" disabled className="pointer-events-auto h-8 px-2 text-xs">−</Button>
                <span className="font-mono">100%</span>
                <Button type="button" size="sm" variant="ghost" disabled className="pointer-events-auto h-8 px-2 text-xs">+</Button>
                <Button type="button" size="sm" variant="outline" disabled className="pointer-events-auto h-8 px-2 text-xs">Fit soon</Button>
              </div>
            </div>
            {activePanel === "starter" ? <div id="canvas-panel-starter" className="pointer-events-none absolute left-4 top-20 z-10 max-w-sm rounded-2xl border border-zinc-200 bg-white/92 p-4 text-zinc-900 shadow-xl backdrop-blur">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="font-mono text-[10px]">Blank canvas</Badge>
                <Badge variant="secondary" className="font-mono text-[10px]">{saveLabel(persistence.saveState)}</Badge>
                <Badge variant="outline" className="font-mono text-[10px]">Tool: {activeTool}</Badge>
              </div>
              <h2 className="font-heading text-base font-semibold">Start drawing with shape, connector, text, freehand, or eraser tools.</h2>
              <p className="mt-1 text-sm text-zinc-600">{meeting ? `Meeting context: ${meeting.title}. ` : ""}Edits save to a versioned meeting scene; use Ctrl/⌘+Z, Ctrl/⌘+Shift+Z, Delete, and Space/Hand for common edit actions.</p>
              <p className="mt-2 text-xs text-zinc-500" aria-live="polite">{exportLabel(exportStatus)}</p>
              <div className="pointer-events-auto mt-3 flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                  className="sr-only"
                  aria-label="Upload image to canvas"
                  onChange={requestImageUpload}
                />
                <Button type="button" size="sm" variant="outline" onClick={() => fileInputRef.current?.click()} disabled={engineStatus !== "ready"}>
                  Upload image
                </Button>
                <span className="text-[11px] text-zinc-500">Paste or drop images here. URLs unsupported.</span>
              </div>
              {imageIngestionMessage ? <p className="mt-2 text-xs text-zinc-700" role="status">{imageIngestionMessage}</p> : null}
            </div> : null}
            {activePanel === "frames" ? <aside id="canvas-panel-frames" className="absolute left-4 top-20 z-20 max-h-[calc(100%-7rem)] w-[min(24rem,calc(100%-2rem))] overflow-auto rounded-2xl border border-zinc-200 bg-white/94 p-4 text-zinc-900 shadow-xl backdrop-blur" aria-label="Frame and export controls">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant="default" className="font-mono text-[10px]">Frames</Badge>
                <Badge variant="outline" className="font-mono text-[10px]">slides-ready export</Badge>
              </div>
              <h2 className="font-heading text-sm font-semibold">Named presentation frames</h2>
              <p className="mt-1 text-xs text-zinc-600">Create resizable named frames. Slides export downloads Markdown because PPTX binary generation is not available in this local build.</p>
              <input
                className="mt-3 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900"
                aria-label="Named frame title"
                value={frameName}
                onChange={(event) => setFrameName(event.target.value)}
              />
              <div className="mt-3 flex flex-wrap gap-2" aria-label="Frame export actions">
                <Button type="button" size="sm" variant="outline" onClick={requestNamedFrame} disabled={!canRenderEngine}>Add named frame</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => requestExport("slides")} disabled={!canRenderEngine}>Export slides</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => requestExport("markdown")} disabled={!canRenderEngine}>Export Markdown</Button>
              </div>
              {!canRenderEngine ? <p className="mt-2 text-xs text-amber-700">Frames wait for saved scene load.</p> : null}
              {frameMessage ? <p className="mt-2 text-xs text-zinc-700" role="status">{frameMessage}</p> : null}
            </aside> : null}
            {activePanel === "layout" ? <aside id="canvas-panel-layout" className="absolute left-4 top-20 z-20 max-h-[calc(100%-7rem)] w-[min(24rem,calc(100%-2rem))] overflow-auto rounded-2xl border border-zinc-200 bg-white/94 p-4 text-zinc-900 shadow-xl backdrop-blur" aria-label="Smart layout controls">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant="default" className="font-mono text-[10px]">Smart layout</Badge>
                <Badge variant="outline" className="font-mono text-[10px]">generated objects</Badge>
              </div>
              <h2 className="font-heading text-sm font-semibold">Clean generated diagrams</h2>
              <p className="mt-1 text-xs text-zinc-600">Auto-layout and tidy move generated shapes and labels while preserving manual edits, image files, evidence refs, and custom metadata.</p>
              <div className="mt-3 flex flex-wrap gap-2" aria-label="Smart layout actions">
                <Button type="button" size="sm" variant="outline" onClick={() => applySmartLayout("left-to-right")} disabled={!canRenderEngine}>Left-to-right</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => applySmartLayout("top-down")} disabled={!canRenderEngine}>Top-down</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => applySmartLayout("tidy")} disabled={!canRenderEngine}>Tidy</Button>
              </div>
              {!canRenderEngine ? <p className="mt-2 text-xs text-amber-700">Smart layout waits for saved scene load.</p> : null}
              {layoutMessage ? <p className="mt-2 text-xs text-zinc-700" role="status">{layoutMessage}</p> : null}
            </aside> : null}
            {activePanel === "library" ? <aside id="canvas-panel-library" className="absolute right-4 top-20 z-20 max-h-[calc(100%-7rem)] w-[min(24rem,calc(100%-2rem))] overflow-auto rounded-2xl border border-zinc-200 bg-white/94 p-4 text-zinc-900 shadow-xl backdrop-blur" aria-label="Khanect technical library">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant="default" className="font-mono text-[10px]">Library</Badge>
                <Badge variant="outline" className="font-mono text-[10px]">technical symbols</Badge>
              </div>
              <h2 className="font-heading text-sm font-semibold">Khanect technical library</h2>
              <p className="mt-1 text-xs text-zinc-600">Search bounded first-party icons and shapes. Inserted items stay editable and save with scene JSON.</p>
              <input
                className="mt-3 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900"
                aria-label="Search Khanect technical library"
                placeholder="Search users, API, database…"
                value={libraryQuery}
                onChange={(event) => setLibraryQuery(event.target.value)}
              />
              {libraryItems.length ? (
                <div className="mt-3 grid grid-cols-2 gap-2" role="list" aria-label="Khanect library results">
                  {libraryItems.map((item) => (
                    <Button key={item.id} type="button" variant="outline" size="sm" className="h-auto justify-start border-zinc-300 bg-white p-2 text-left text-zinc-900 hover:bg-zinc-100" onClick={() => requestLibraryInsert(item)} disabled={!canRenderEngine}>
                      <span>
                        <span className="block text-xs font-semibold">{item.label}</span>
                        <span className="block text-[10px] uppercase tracking-wide text-zinc-500">{item.kind}</span>
                      </span>
                    </Button>
                  ))}
                </div>
              ) : (
                <p className="mt-3 rounded-lg border border-dashed border-zinc-300 p-3 text-xs text-zinc-500" role="status">No library symbols match “{libraryQuery}”. Try users, API, database, queue, cache, worker, AI model, search, storage, server, or cloud.</p>
              )}
              {!canRenderEngine ? <p className="mt-2 text-xs text-amber-700">Library insert waits for saved scene load.</p> : null}
              {libraryMessage ? <p className="mt-2 text-xs text-zinc-700" role="status">{libraryMessage}</p> : null}
            </aside> : null}
            {activePanel === "review" ? <aside id="canvas-panel-review" className="absolute left-4 top-20 z-20 max-h-[calc(100%-7rem)] w-[min(24rem,calc(100%-2rem))] overflow-auto rounded-2xl border border-zinc-200 bg-white/94 p-4 text-zinc-900 shadow-xl backdrop-blur" aria-label="Review widgets panel">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant="default" className="font-mono text-[10px]">Review widgets</Badge>
                <Badge variant="outline" className="font-mono text-[10px]">comments + stickies</Badge>
              </div>
              <h2 className="font-heading text-sm font-semibold">Meeting review tools</h2>
              <p className="mt-1 text-xs text-zinc-600">Add portable sticky notes, cluster them locally, and insert persistent section widgets.</p>
              <input
                className="mt-3 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900"
                aria-label="Sticky note text"
                value={stickyText}
                onChange={(event) => setStickyText(event.target.value)}
              />
              <div className="mt-3 flex flex-wrap gap-2" aria-label="Review widget actions">
                <Button type="button" size="sm" variant="outline" onClick={requestStickyNote} disabled={!canRenderEngine}>Add sticky note</Button>
                <Button type="button" size="sm" variant="outline" onClick={requestClusterStickies} disabled={!canRenderEngine}>Cluster stickies</Button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2" role="list" aria-label="Section widget catalog">
                {SECTION_WIDGETS.map((section) => (
                  <Button key={section.type} type="button" variant="outline" size="sm" className="h-auto justify-start border-zinc-300 bg-white p-2 text-left text-zinc-900 hover:bg-zinc-100" onClick={() => requestSectionWidget(section.type)} disabled={!canRenderEngine}>
                    {section.label}
                  </Button>
                ))}
              </div>
              {reviewMessage ? <p className="mt-2 text-xs text-zinc-700" role="status">{reviewMessage}</p> : null}
            </aside> : null}
            {activePanel === "templates" ? <aside id="canvas-panel-templates" className="absolute right-4 top-20 z-20 max-h-[calc(100%-7rem)] w-[min(24rem,calc(100%-2rem))] overflow-auto rounded-2xl border border-zinc-200 bg-white/94 p-4 text-zinc-900 shadow-xl backdrop-blur" aria-label="Canvas template catalog">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant="default" className="font-mono text-[10px]">Templates</Badge>
                <Badge variant="outline" className="font-mono text-[10px]">editable starters</Badge>
              </div>
              <h2 className="font-heading text-sm font-semibold">Starter templates</h2>
              <p className="mt-1 text-xs text-zinc-600">Insert editable architecture, flowchart, swimlane, roadmap, decision tree, and action board diagrams with attached connectors.</p>
              <div className="mt-3 grid grid-cols-2 gap-2" role="list" aria-label="Canvas template results">
                {CANVAS_TEMPLATES.map((template) => (
                  <Button key={template.id} type="button" variant="outline" size="sm" className="h-auto justify-start border-zinc-300 bg-white p-2 text-left text-zinc-900 hover:bg-zinc-100" onClick={() => requestTemplateInsert(template.id)} disabled={!canRenderEngine}>
                    <span>
                      <span className="block text-xs font-semibold">{template.label}</span>
                      <span className="block text-[10px] leading-4 text-zinc-500">{template.description}</span>
                    </span>
                  </Button>
                ))}
              </div>
              {!canRenderEngine ? <p className="mt-2 text-xs text-amber-700">Template insert waits for saved scene load.</p> : null}
              {templateMessage ? <p className="mt-2 text-xs text-zinc-700" role="status">{templateMessage}</p> : null}
            </aside> : null}
            {activePanel === "mermaid" ? <aside id="canvas-panel-mermaid" className="absolute bottom-4 left-4 z-20 max-h-[calc(100%-7rem)] w-[min(28rem,calc(100%-2rem))] overflow-auto rounded-2xl border border-zinc-200 bg-white/94 p-4 text-zinc-900 shadow-xl backdrop-blur" aria-label="Mermaid source panel">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant={mermaidSource.isMermaid ? "default" : "secondary"} className="font-mono text-[10px]">Mermaid source</Badge>
                <Badge variant="outline" className="font-mono text-[10px]">{mermaidSource.sourceType}</Badge>
              </div>
              <h2 className="font-heading text-sm font-semibold">Original Mermaid fallback</h2>
              <p className="mt-1 text-xs text-zinc-600">{mermaidSource.message}</p>
              <p className="mt-1 text-xs text-zinc-500">Supported now: flowchart/graph TD, TB, LR, RL, BT with simple nodes, labels, and arrows. Unsupported syntax fails or is reported without changing the saved scene.</p>
              <p className="mt-1 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800">Source sync warning: rendering Mermaid into canvas is supported for simple diagrams; reverse sync from arbitrary canvas edits back to Mermaid is unsupported.</p>
              {mermaidSource.source ? (
                <>
                  <pre className="mt-3 max-h-28 overflow-auto whitespace-pre-wrap rounded-lg bg-zinc-900 p-3 font-mono text-[11px] text-zinc-50" aria-label="Original Mermaid source">{mermaidSource.source}</pre>
                  <Button type="button" size="sm" className="mt-3" onClick={requestMermaidRender} disabled={!mermaidSource.isMermaid || persistence.saveState === "loading"}>
                    Render supported Mermaid
                  </Button>
                </>
              ) : (
                <p className="mt-3 rounded-lg border border-dashed border-zinc-300 p-3 text-xs text-zinc-500">No source to render yet. Canvas edits remain available.</p>
              )}
              {mermaidRenderMessage ? <p className="mt-2 text-xs text-zinc-700" role="status">{mermaidRenderMessage}</p> : null}
            </aside> : null}
            {activePanel === "ai" ? <aside id="canvas-panel-ai" className="absolute bottom-4 right-4 z-20 max-h-[calc(100%-7rem)] w-[min(28rem,calc(100%-2rem))] overflow-auto rounded-2xl border border-zinc-200 bg-white/94 p-4 text-zinc-900 shadow-xl backdrop-blur" aria-label="AI scene panel">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant="default" className="font-mono text-[10px]">AI scene JSON</Badge>
                <Badge variant="outline" className="font-mono text-[10px]">bounded schema</Badge>
              </div>
              <h2 className="font-heading text-sm font-semibold">Structured AI scene objects</h2>
              <p className="mt-1 text-xs text-zinc-600">Paste JSON with elements for rectangle, ellipse, diamond, text, line, or arrow. Invalid JSON fails safely without saving or replacing the scene.</p>
              <textarea
                className="mt-3 min-h-24 w-full rounded-lg border border-zinc-300 bg-white p-3 font-mono text-[11px] text-zinc-900"
                aria-label="AI scene JSON input"
                value={aiSceneText}
                onChange={(event) => setAiSceneText(event.target.value)}
                spellCheck={false}
              />
              <Button type="button" size="sm" className="mt-3" onClick={requestAiSceneRender} disabled={persistence.saveState === "loading"}>
                Render AI scene JSON
              </Button>
              {aiSceneRenderMessage ? <p className="mt-2 text-xs text-zinc-700" role="status">{aiSceneRenderMessage}</p> : null}
            </aside> : null}
            {canRenderEngine ? (
              <CanvasEngineHost
                key={persistence.scene?.id ?? "standalone"}
                mode="edit"
                height="100%"
                initialScene={persistence.scene?.scene_json ?? null}
                activeTool={activeTool}
                command={command}
                exportRequest={exportRequest}
                onExportStatusChange={setExportStatus}
                onSceneChange={(nextScene) => {
                  latestSceneRef.current = nextScene;
                  persistence.scheduleSave(nextScene);
                }}
                onSelectionChange={setSelectedElements}
                onStatusChange={setEngineStatus}
                className="h-full min-h-[560px]"
              />
            ) : (
              <div className="flex h-full min-h-[560px] items-center justify-center text-sm text-zinc-600" role="status">Loading saved canvas scene…</div>
            )}
          </section>

          {persistence.error ? (
            <div className="sr-only" role="status">{saveLabel(persistence.saveState)}: {persistence.error}</div>
          ) : null}

          {persistence.conflictScene ? (
            <div className="sr-only" role="status">Server has canvas scene version {persistence.conflictScene.version}; local edits were not overwritten.</div>
          ) : null}

          {evidenceMessage ? <div className="sr-only" role="status">{evidenceMessage}</div> : null}

          <CanvasInspector meeting={meeting} saveState={persistence.saveState} version={persistence.scene?.version} error={persistence.error} selectedElements={selectedElements} onOpenEvidence={openEvidenceRef} onRegenerateSelected={requestRegenerateSelected} regenerationMessage={regenerationMessage} onAddComment={requestSelectedComment} onAddAnnotation={requestSelectedAnnotation} onVotePriority={requestSelectedVotePriority} />
        </section>
      </div>
    </main>
  );
}
