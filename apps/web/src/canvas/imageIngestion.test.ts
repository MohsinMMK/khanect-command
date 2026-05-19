import { describe, expect, it, vi } from "vitest";
import { addImageFileToCanvas, CANVAS_IMAGE_MAX_BYTES, decodeCanvasImageFile, validateCanvasImageFileBasics } from "./imageIngestion";

function file(name: string, type: string, size = 10) {
  return new File([new Uint8Array(size)], name, { type, lastModified: 1 });
}

function mockApi() {
  return {
    getAppState: vi.fn(() => ({ width: 1000, height: 800, scrollX: 0, scrollY: 0 })),
    getSceneElementsIncludingDeleted: vi.fn(() => [{ id: "manual", type: "rectangle" }]),
    getFiles: vi.fn(() => ({ existing: { id: "existing" } })),
    addFiles: vi.fn(),
    updateScene: vi.fn(),
  };
}

describe("imageIngestion", () => {
  it("rejects unsupported image types before reading", () => {
    expect(validateCanvasImageFileBasics(file("notes.txt", "text/plain"))).toMatch(/Unsupported image type/);
  });

  it("rejects oversized files before reading", () => {
    expect(validateCanvasImageFileBasics(file("huge.png", "image/png", CANVAS_IMAGE_MAX_BYTES + 1))).toMatch(/too large/);
  });

  it("rejects corrupt or unloadable image decode failures", async () => {
    const originalFileReader = globalThis.FileReader;
    class FailingFileReader {
      result: string | ArrayBuffer | null = null;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsDataURL() {
        this.onerror?.();
      }
    }
    vi.stubGlobal("FileReader", FailingFileReader);

    await expect(decodeCanvasImageFile(file("bad.png", "image/png"))).resolves.toEqual({ ok: false, error: "Image could not be read." });

    vi.stubGlobal("FileReader", originalFileReader);
  });

  it("rejects over-dimension decoded images without scene mutation", async () => {
    const api = mockApi();
    const result = await addImageFileToCanvas(api as never, file("poster.png", "image/png"), async () => ({
      ok: false,
      error: "Image dimensions are too large. Maximum supported size is 4096×4096 or 16 megapixels.",
    }));

    expect(result).toEqual({ ok: false, error: expect.stringContaining("dimensions are too large") });
    expect(api.addFiles).not.toHaveBeenCalled();
    expect(api.updateScene).not.toHaveBeenCalled();
  });

  it("adds validated image files and returns scene with linked metadata", async () => {
    const api = mockApi();
    const result = await addImageFileToCanvas(api as never, file("diagram.png", "image/png"), async () => ({
      ok: true,
      width: 800,
      height: 400,
      dataUrl: "data:image/png;base64,abc",
    }));

    expect(result).toEqual(expect.objectContaining({ ok: true, width: 800, height: 400 }));
    expect(api.addFiles).toHaveBeenCalledWith([expect.objectContaining({ mimeType: "image/png", dataURL: "data:image/png;base64,abc" })]);
    expect(api.updateScene).toHaveBeenCalledWith(expect.objectContaining({
      elements: expect.arrayContaining([expect.objectContaining({ type: "image", fileId: expect.stringMatching(/^khanect-image-file-/) })]),
    }));
    expect(result.ok && result.scene.files).toEqual(expect.objectContaining({ existing: { id: "existing" } }));
    expect(result.ok && result.scene.elements).toEqual(expect.arrayContaining([
      expect.objectContaining({
        type: "image",
        customData: expect.objectContaining({
          khanect: expect.objectContaining({ fileName: "diagram.png", naturalWidth: 800, naturalHeight: 400 }),
        }),
      }),
    ]));
  });
});
