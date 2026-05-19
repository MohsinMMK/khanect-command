import type { BinaryFileData, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { FileId } from "@excalidraw/excalidraw/element/types";
import type { CanvasSceneJson } from "../api";

export const CANVAS_IMAGE_ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/svg+xml"] as const;
export const CANVAS_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const CANVAS_IMAGE_MAX_EDGE_PX = 4096;
export const CANVAS_IMAGE_MAX_PIXELS = 16_000_000;

export type CanvasImageIngestionSource = "upload" | "paste" | "drop";

export type CanvasImageValidationResult =
  | { ok: true; width: number; height: number; dataUrl: string }
  | { ok: false; error: string };

export type CanvasImageIngestResult =
  | { ok: true; scene: CanvasSceneJson; fileId: string; elementId: string; width: number; height: number }
  | { ok: false; error: string };

export type CanvasImageDecoder = (file: File) => Promise<CanvasImageValidationResult>;

export function isSupportedCanvasImageType(type: string) {
  return CANVAS_IMAGE_ACCEPTED_TYPES.includes(type as (typeof CANVAS_IMAGE_ACCEPTED_TYPES)[number]);
}

export function extractImageFiles(fileList: FileList | File[] | null | undefined) {
  return Array.from(fileList ?? []).filter((file) => file.type.startsWith("image/"));
}

export function validateCanvasImageFileBasics(file: File): string | null {
  if (!isSupportedCanvasImageType(file.type)) {
    return "Unsupported image type. Use PNG, JPEG, WebP, GIF, or SVG.";
  }

  if (file.size > CANVAS_IMAGE_MAX_BYTES) {
    return "Image is too large. Maximum supported size is 5 MiB.";
  }

  return null;
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Image could not be read."));
    };
    reader.onerror = () => reject(new Error("Image could not be read."));
    reader.readAsDataURL(file);
  });
}

function loadImageDimensions(dataUrl: string) {
  return new Promise<{ width: number; height: number }>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth || image.width, height: image.naturalHeight || image.height });
    image.onerror = () => reject(new Error("Image could not be decoded."));
    image.src = dataUrl;
  });
}

export async function decodeCanvasImageFile(file: File): Promise<CanvasImageValidationResult> {
  const basicsError = validateCanvasImageFileBasics(file);
  if (basicsError) return { ok: false, error: basicsError };

  try {
    const dataUrl = await readFileAsDataUrl(file);
    const { width, height } = await loadImageDimensions(dataUrl);
    const pixels = width * height;

    if (!width || !height) {
      return { ok: false, error: "Image dimensions could not be detected." };
    }

    if (width > CANVAS_IMAGE_MAX_EDGE_PX || height > CANVAS_IMAGE_MAX_EDGE_PX || pixels > CANVAS_IMAGE_MAX_PIXELS) {
      return { ok: false, error: "Image dimensions are too large. Maximum supported size is 4096×4096 or 16 megapixels." };
    }

    return { ok: true, width, height, dataUrl };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Image could not be decoded." };
  }
}

function createImageIds(file: File) {
  const token = `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2)}`;
  const safeToken = token.replace(/[^a-zA-Z0-9_-]/g, "-");
  return {
    fileId: `khanect-image-file-${safeToken}`,
    elementId: `khanect-image-${safeToken}`,
  };
}

function nextImagePosition(api: ExcalidrawImperativeAPI) {
  const appState = api.getAppState();
  const width = typeof appState.width === "number" && appState.width > 0 ? appState.width : 1200;
  const height = typeof appState.height === "number" && appState.height > 0 ? appState.height : 800;
  const scrollX = typeof appState.scrollX === "number" ? appState.scrollX : 0;
  const scrollY = typeof appState.scrollY === "number" ? appState.scrollY : 0;
  return { x: Math.round(-scrollX + width / 2 - 160), y: Math.round(-scrollY + height / 2 - 120) };
}

export async function addImageFileToCanvas(
  api: ExcalidrawImperativeAPI,
  file: File,
  decoder: CanvasImageDecoder = decodeCanvasImageFile,
): Promise<CanvasImageIngestResult> {
  const decoded = await decoder(file);
  if (!decoded.ok) return decoded;

  const { fileId, elementId } = createImageIds(file);
  const now = Date.now();
  const maxDisplayWidth = 480;
  const scale = Math.min(1, maxDisplayWidth / decoded.width);
  const width = Math.max(1, Math.round(decoded.width * scale));
  const height = Math.max(1, Math.round(decoded.height * scale));
  const { x, y } = nextImagePosition(api);

  const binaryFile: BinaryFileData = {
    id: fileId as FileId,
    mimeType: file.type as BinaryFileData["mimeType"],
    dataURL: decoded.dataUrl as BinaryFileData["dataURL"],
    created: now,
  };

  const imageElement = {
    id: elementId,
    type: "image",
    x,
    y,
    width,
    height,
    angle: 0,
    strokeColor: "transparent",
    backgroundColor: "transparent",
    fillStyle: "solid",
    strokeWidth: 1,
    strokeStyle: "solid",
    roughness: 0,
    opacity: 100,
    groupIds: [],
    frameId: null,
    roundness: null,
    seed: Math.floor(Math.random() * 2_147_483_647),
    version: 1,
    versionNonce: Math.floor(Math.random() * 2_147_483_647),
    index: null,
    isDeleted: false,
    boundElements: null,
    updated: now,
    link: null,
    locked: false,
    fileId: fileId as FileId,
    status: "saved",
    scale: [1, 1],
    crop: null,
    customData: {
      khanect: {
        source: "image_upload",
        fileName: file.name,
        mimeType: file.type,
        size: file.size,
        naturalWidth: decoded.width,
        naturalHeight: decoded.height,
        addedAt: new Date(now).toISOString(),
      },
    },
  };

  const nextElements = [...api.getSceneElementsIncludingDeleted(), imageElement];
  const nextFiles = { ...api.getFiles(), [fileId]: binaryFile };

  api.addFiles([binaryFile]);
  api.updateScene({
    elements: nextElements as never,
    captureUpdate: "IMMEDIATELY",
  });

  return {
    ok: true,
    scene: {
      elements: nextElements,
      appState: api.getAppState(),
      files: nextFiles,
    },
    fileId,
    elementId,
    width: decoded.width,
    height: decoded.height,
  };
}
