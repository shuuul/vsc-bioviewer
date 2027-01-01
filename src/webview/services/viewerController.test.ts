import { describe, expect, it, vi } from "vitest";
import type { WebviewToExtensionMessage } from "../../shared/webviewProtocol";
import { ViewerController, type ViewerBackend } from "./viewerController";

function makeController() {
  const loadVolume = vi.fn(async () => {});
  const loadPymolSession = vi.fn(async () => ({ objectIds: ["s1"] }));
  const loadMolViewSpec = vi.fn(async () => ({
    objectIds: [],
    labelIds: [],
    tooltips: [],
    restoredCamera: false,
    warnings: [],
  }));
  const loadXrayDensity = vi.fn(async () => ({}));
  const loadPubChem = vi.fn(async () => "p1");
  const loadPdbCcd = vi.fn(async () => "c1");
  const loadSmiles = vi.fn(async () => "m1");
  const loadEsmAtlas = vi.fn(async () => "e1");
  const backend = {
    loadPdb: vi.fn(async () => {}),
    loadAlphaFoldDb: vi.fn(async () => {}),
    loadEmdb: vi.fn(async () => {}),
    loadXrayDensity,
    loadPubChem,
    loadPdbCcd,
    loadSmiles,
    loadEsmAtlas,
    loadStructure: vi.fn(async () => {}),
    loadVolume,
    loadMarkers: vi.fn(async () => {}),
    loadPymolSession,
    loadMolViewSpec,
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
  return {
    controller,
    result,
    loadVolume,
    loadPymolSession,
    loadMolViewSpec,
    loadXrayDensity,
    loadPubChem,
    loadPdbCcd,
    loadSmiles,
    loadEsmAtlas,
  };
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

  it("hands PyMOL .pse sessions to MolStudio as raw bytes", async () => {
    const { controller, result, loadPymolSession } = makeController();
    const bytes = new Uint8Array([0x80, 0x02, 0x7d, 0x2e]);
    controller.enqueue({
      command: "loadPymolSession",
      data: bytes,
      format: "pse",
      isCompressed: false,
      label: "session",
      target: { mode: "current" },
      requestId: "r3",
    });
    expect(await result).toMatchObject({ command: "loadResult", requestId: "r3", success: true });
    expect(loadPymolSession).toHaveBeenCalledWith({ data: bytes, label: "session" });
  });

  it("hands MolViewSpec JSON to MolStudio as text", async () => {
    const { controller, result, loadMolViewSpec } = makeController();
    controller.enqueue({
      command: "loadMolViewSpec",
      data: new TextEncoder().encode('{"root":{}}'),
      format: "mvsj",
      isCompressed: false,
      label: "scene",
      target: { mode: "current" },
      requestId: "r5",
    });
    expect(await result).toMatchObject({ command: "loadResult", requestId: "r5", success: true });
    expect(loadMolViewSpec).toHaveBeenCalledWith('{"root":{}}', { label: "scene" });
  });

  it("hands MolViewSpec archives to MolStudio as bytes", async () => {
    const { controller, result, loadMolViewSpec } = makeController();
    const bytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
    controller.enqueue({
      command: "loadMolViewSpec",
      data: bytes,
      format: "mvsx",
      isCompressed: false,
      label: "scene",
      target: { mode: "current" },
      requestId: "r6",
    });
    expect(await result).toMatchObject({ command: "loadResult", requestId: "r6", success: true });
    expect(loadMolViewSpec).toHaveBeenCalledWith(bytes, { label: "scene" });
  });

  it("routes extended database loaders to MolStudio", async () => {
    const { controller, result, loadPubChem } = makeController();
    controller.enqueue({
      command: "loadPubChem",
      accession: "aspirin",
      target: { mode: "current" },
      requestId: "r4",
    });
    expect(await result).toMatchObject({ command: "loadResult", requestId: "r4", success: true });
    expect(loadPubChem).toHaveBeenCalledWith("aspirin");
  });
});
