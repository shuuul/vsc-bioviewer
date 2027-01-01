import * as assert from "assert";
import {
  isExtensionToWebviewMessage,
  isWebviewConfig,
  isWebviewToExtensionMessage,
} from "../../shared/webviewProtocol";

suite("BioViewer Load Protocol", () => {
  test("Requires request identifiers, valid targets and valid result payloads", () => {
    const target = { mode: "new", batchId: "batch-1", tabTitle: "file.cif" };
    assert.ok(
      isExtensionToWebviewMessage({
        command: "loadPdb",
        accession: "6giq",
        target,
        requestId: "1",
      }),
    );
    assert.ok(
      !isExtensionToWebviewMessage({ command: "loadPdb", accession: "6giq", requestId: "1" }),
    );
    assert.ok(!isExtensionToWebviewMessage({ command: "loadPdb", accession: "6giq", target }));
    assert.ok(
      !isExtensionToWebviewMessage({
        command: "loadPdb",
        accession: "6giq",
        target,
        requestId: " ",
      }),
    );
    assert.ok(
      isWebviewToExtensionMessage({ command: "loadResult", requestId: "1", success: true }),
    );
    assert.ok(
      isWebviewToExtensionMessage({
        command: "loadResult",
        requestId: "1",
        success: true,
        tabId: "tab-1",
      }),
    );
    assert.ok(
      isWebviewToExtensionMessage({
        command: "loadResult",
        requestId: "1",
        success: false,
        error: "Invalid file",
      }),
    );
    assert.ok(
      !isWebviewToExtensionMessage({ command: "loadResult", requestId: "1", success: false }),
    );
    assert.ok(
      !isWebviewToExtensionMessage({ command: "loadResult", requestId: "1", success: "true" }),
    );
    assert.ok(!isWebviewToExtensionMessage({ command: "loadResult", success: true }));
  });

  test("Validates each load target shape", () => {
    const base = { command: "loadPdb", accession: "6giq", requestId: "1" };
    assert.ok(
      isExtensionToWebviewMessage({
        ...base,
        target: { mode: "new", batchId: "b", tabTitle: "t" },
      }),
    );
    assert.ok(isExtensionToWebviewMessage({ ...base, target: { mode: "current" } }));
    assert.ok(
      isExtensionToWebviewMessage({
        ...base,
        target: { mode: "current", batchId: "b", tabTitle: "t" },
      }),
    );
    assert.ok(!isExtensionToWebviewMessage({ ...base, target: { mode: "current", tabTitle: 2 } }));
    assert.ok(isExtensionToWebviewMessage({ ...base, target: { mode: "tab", tabId: "tab-3" } }));
    assert.ok(!isExtensionToWebviewMessage({ ...base, target: { mode: "new", batchId: "b" } }));
    assert.ok(!isExtensionToWebviewMessage({ ...base, target: { mode: "new", tabTitle: "t" } }));
    assert.ok(!isExtensionToWebviewMessage({ ...base, target: { mode: "tab" } }));
    assert.ok(!isExtensionToWebviewMessage({ ...base, target: { mode: "unknown" } }));
    assert.ok(!isExtensionToWebviewMessage({ ...base, target: "new" }));
  });

  test("The saveFile message accepts an optional gzip flag", () => {
    assert.ok(
      isWebviewToExtensionMessage({
        command: "saveFile",
        requestId: "1",
        filename: "x.tif",
        data: new Uint8Array(4),
      }),
    );
    assert.ok(
      isWebviewToExtensionMessage({
        command: "saveFile",
        requestId: "1",
        filename: "x.tif",
        data: new Uint8Array(4),
        gzipped: true,
      }),
    );
    assert.ok(
      !isWebviewToExtensionMessage({
        command: "saveFile",
        requestId: "1",
        filename: "x.tif",
        data: new Uint8Array(4),
        gzipped: "yes",
      }),
    );
    assert.ok(
      !isWebviewToExtensionMessage({
        command: "saveFile",
        requestId: "1",
        filename: "x.tif",
        data: [1, 2],
      }),
    );
  });

  test("The openFiles message accepts an optional tab scope", () => {
    assert.ok(isWebviewToExtensionMessage({ command: "openFiles" }));
    assert.ok(isWebviewToExtensionMessage({ command: "openFiles", tabId: "tab-2" }));
    assert.ok(!isWebviewToExtensionMessage({ command: "openFiles", tabId: 2 }));
  });

  test("Validates extended database and PyMOL session load messages", () => {
    const target = { mode: "current" as const };
    for (const command of [
      "loadXrayDensity",
      "loadPubChem",
      "loadPdbCcd",
      "loadSmiles",
      "loadEsmAtlas",
    ]) {
      assert.ok(
        isExtensionToWebviewMessage({ command, accession: "1cbs", target, requestId: "1" }),
      );
    }
    assert.ok(
      isExtensionToWebviewMessage({
        command: "loadPymolSession",
        data: new Uint8Array([0x80, 0x02]),
        format: "pse",
        isCompressed: false,
        label: "scene",
        target,
        requestId: "2",
      }),
    );
    assert.ok(
      !isExtensionToWebviewMessage({
        command: "loadPymolSession",
        data: new Uint8Array([0x80, 0x02]),
        format: "pdb",
        isCompressed: false,
        label: "scene",
        target,
        requestId: "3",
      }),
    );
  });

  test("Validates MolViewSpec load messages", () => {
    const target = { mode: "current" as const };
    for (const format of ["mvsj", "mvsx"]) {
      assert.ok(
        isExtensionToWebviewMessage({
          command: "loadMolViewSpec",
          data: new Uint8Array([0x7b]),
          format,
          isCompressed: false,
          label: "scene",
          target,
          requestId: `mvs-${format}`,
        }),
      );
    }
    assert.ok(
      !isExtensionToWebviewMessage({
        command: "loadMolViewSpec",
        data: new Uint8Array([0x7b]),
        format: "pdb",
        isCompressed: false,
        label: "scene",
        target,
        requestId: "mvs-invalid",
      }),
    );
  });

  test("The webview config requires every engine's assets", () => {
    const engine = {
      wasmUrl: "https://test.invalid/wasm",
      workerUrl: "https://test.invalid/worker.js",
    };
    const config = {
      settings: { customColors: [], locale: null },
      displayLanguage: "en",
      engines: {
        scene: { wasmUrl: "https://test.invalid/scene.wasm" },
        surface: { ...engine },
        metrics: { ...engine },
        flashVesper: { ...engine, cpuWorkerUrl: "https://test.invalid/cpu-worker.js" },
        trajectory: { ...engine },
        crystallography: { ...engine },
        daq: {
          wasmUrl: "https://test.invalid/daq.wasm",
          cpuWorkerUrl: "https://test.invalid/daq-cpu-worker.js",
        },
      },
    };
    assert.ok(isWebviewConfig(config));
    assert.ok(
      !isWebviewConfig({
        ...config,
        engines: { ...config.engines, metrics: { wasmUrl: engine.wasmUrl } },
      }),
    );
    assert.ok(
      !isWebviewConfig({
        ...config,
        engines: { ...config.engines, surface: { ...engine, workerUrl: "" } },
      }),
    );
    assert.ok(
      !isWebviewConfig({
        ...config,
        engines: { ...config.engines, crystallography: undefined },
      }),
    );
    assert.ok(
      !isWebviewConfig({
        ...config,
        engines: { ...config.engines, scene: undefined },
      }),
    );
    assert.ok(
      !isWebviewConfig({
        ...config,
        engines: { ...config.engines, scene: { wasmUrl: "" } },
      }),
    );
    assert.ok(
      !isWebviewConfig({
        ...config,
        engines: { ...config.engines, daq: { wasmUrl: "https://test.invalid/daq.wasm" } },
      }),
    );
    assert.ok(!isWebviewConfig({ ...config, engines: { surface: config.engines.surface } }));
    assert.ok(!isWebviewConfig({ ...config, settings: { customColors: [] } }));
  });
});
