import { describe, expect, it, vi } from "vitest";
import type { WebviewToExtensionMessage } from "../../shared/webviewProtocol";
import { ViewerController, type ViewerBackend } from "./viewerController";

function makeController() {
  const loadVolume = vi.fn(async () => {});
  const backend = {
    plugin: {},
    loadPdb: vi.fn(async () => {}),
    loadAlphaFoldDb: vi.fn(async () => {}),
    loadEmdb: vi.fn(async () => {}),
    loadStructure: vi.fn(async () => {}),
    loadVolume,
    loadMarkers: vi.fn(async () => {}),
  } as unknown as ViewerBackend;
  let resolveResult!: (message: WebviewToExtensionMessage) => void;
  const result = new Promise<WebviewToExtensionMessage>((resolve) => {
    resolveResult = resolve;
  });
  const controller = new ViewerController(backend, (message) => {
    if (message.command === "loadResult") {
      resolveResult(message);
    }
  });
  return { controller, result, loadVolume };
}

describe("ViewerController volume decoding", () => {
  it("hands SF-CIF to MolStudio as text, not BinaryCIF bytes", async () => {
    const { controller, result, loadVolume } = makeController();
    controller.enqueue({
      command: "loadVolume",
      data: new TextEncoder().encode("data_test\n_cell.length_a 10\n"),
      format: "sfcif",
      isCompressed: false,
      label: "sf",
      target: { mode: "current" },
      requestId: "r1",
    });
    expect(await result).toMatchObject({ command: "loadResult", requestId: "r1", success: true });
    expect(loadVolume).toHaveBeenCalledWith({
      data: "data_test\n_cell.length_a 10\n",
      label: "sf",
      format: "sfcif",
    });
  });

  it("keeps MTZ volume input as bytes", async () => {
    const { controller, result, loadVolume } = makeController();
    const bytes = new Uint8Array([0x4d, 0x54, 0x5a, 0x20]);
    controller.enqueue({
      command: "loadVolume",
      data: bytes,
      format: "mtz",
      isCompressed: false,
      label: "reflections",
      target: { mode: "current" },
      requestId: "r2",
    });
    expect(await result).toMatchObject({ command: "loadResult", requestId: "r2", success: true });
    expect(loadVolume).toHaveBeenCalledWith({
      data: bytes,
      label: "reflections",
      format: "mtz",
    });
  });
});
