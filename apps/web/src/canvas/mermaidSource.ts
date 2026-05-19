import type { CanvasSceneJson } from "../api";

export type MermaidSourceState = {
  source: string;
  sourceType: "empty" | "mermaid" | "other";
  message: string;
  isMermaid: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sourceFromSceneJson(sceneJson: CanvasSceneJson | null | undefined): string {
  if (!isRecord(sceneJson)) return "";
  const metadata = sceneJson.khanect;
  if (!isRecord(metadata)) return "";
  const mermaid = metadata.mermaid;
  if (!isRecord(mermaid)) return "";
  return typeof mermaid.source === "string" ? mermaid.source : "";
}

export function deriveMermaidSourceState(args: {
  sourceType?: string;
  sourceText?: string;
  sceneJson?: CanvasSceneJson | null;
}): MermaidSourceState {
  const sourceText = args.sourceText?.trim() ?? "";
  const metadataSource = sourceFromSceneJson(args.sceneJson).trim();
  const source = sourceText || metadataSource;

  if (args.sourceType === "mermaid") {
    return {
      source,
      sourceType: source ? "mermaid" : "empty",
      isMermaid: true,
      message: source
        ? "Original Mermaid source is stored with this editable canvas scene."
        : "Mermaid source is missing. Re-open a Mermaid artifact or attach source before rendering.",
    };
  }

  if (source) {
    return {
      source,
      sourceType: "other",
      isMermaid: false,
      message: "Source text exists, but this scene is not marked as Mermaid.",
    };
  }

  return {
    source: "",
    sourceType: "empty",
    isMermaid: false,
    message: "No Mermaid source is attached to this canvas yet.",
  };
}

export function mermaidSourceFromArtifactContent(content: Record<string, unknown>): string {
  const diagram = content.diagram;
  if (typeof diagram === "string") return diagram.trim();

  const source = content.source;
  if (typeof source === "string") return source.trim();

  const mermaid = content.mermaid;
  if (typeof mermaid === "string") return mermaid.trim();

  return "";
}
