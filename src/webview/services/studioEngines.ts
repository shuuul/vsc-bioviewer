import type {
  ComputeBackend,
  CrystallographyEngineAssets,
  DaqEngineAssets,
  MetricsEngineAssets,
  SurfaceEngineAssets,
  TrajectoryEngineAssets,
} from "@molstudio/core";
import { createFlashVesperBackend, type FlashVesperEngineAssets } from "@molstudio/flashvesper";
import type { WebviewConfig } from "../../shared/webviewProtocol";

async function fetchAsset(url: string, asset: string): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch the MolStudio ${asset} (HTTP ${response.status}).`);
  }
  return response;
}

async function fetchText(url: string, asset: string): Promise<string> {
  return (await fetchAsset(url, asset)).text();
}

/**
 * The Mol* compute engines need workers and wasm modules, but extension resources are
 * served from a different origin than the webview document (`vscode-webview://`), so a
 * worker and the wasm module cannot load them directly. Worker scripts are small and
 * fetched once at startup into blob: URLs, which share the webview's origin. Wasm
 * modules are large, so their bytes load lazily the first time a feature uses the
 * engine; engines accept a `wasmBytes` promise precisely for hosts like this.
 */
export interface StudioEngineAssets {
  /** Scene reactor module for decoding, scene state, and WebGPU/WebGL2 rendering. */
  wasm: string;
  surfaceEngine: SurfaceEngineAssets;
  metricsEngine: MetricsEngineAssets;
  trajectoryEngine: TrajectoryEngineAssets;
  crystallographyEngine: CrystallographyEngineAssets;
  daqEngine: DaqEngineAssets;
  computeBackend: ComputeBackend;
}

interface BlobWorker {
  url: string;
  factory: () => Worker;
}

/** Fetches one worker script into a same-origin blob URL the engines can spawn workers from. */
async function blobWorker(url: string, asset: string): Promise<BlobWorker> {
  const blobUrl = URL.createObjectURL(
    new Blob([await fetchText(url, asset)], { type: "text/javascript" }),
  );
  return { url: blobUrl, factory: () => new Worker(blobUrl, { type: "module" }) };
}

/** Lazily fetches wasm bytes once; workers clone them without a second download. */
function lazyWasmBytes(url: string, asset: string): () => Promise<ArrayBuffer> {
  let pending: Promise<ArrayBuffer> | null = null;
  return () => {
    pending ??= fetchAsset(url, asset).then((response) => response.arrayBuffer());
    return pending;
  };
}

export async function loadEngineAssets(
  engines: WebviewConfig["engines"],
): Promise<StudioEngineAssets> {
  const [
    surfaceWorker,
    metricsWorker,
    flashVesperWorker,
    flashVesperCpuWorker,
    trajectoryWorker,
    crystallographyWorker,
    daqCpuWorker,
  ] = await Promise.all([
    blobWorker(engines.surface.workerUrl, "surface worker"),
    blobWorker(engines.metrics.workerUrl, "metrics worker"),
    blobWorker(engines.flashVesper.workerUrl, "FlashVESPER worker"),
    engines.flashVesper.cpuWorkerUrl
      ? blobWorker(engines.flashVesper.cpuWorkerUrl, "FlashVESPER CPU worker")
      : Promise.resolve(undefined),
    blobWorker(engines.trajectory.workerUrl, "trajectory worker"),
    blobWorker(engines.crystallography.workerUrl, "crystallography worker"),
    blobWorker(engines.daq.cpuWorkerUrl, "DAQ CPU worker"),
  ]);
  const flashVesperAssets = withLazyBytes<FlashVesperEngineAssets>(engines.flashVesper.wasmUrl, {
    makeWorker: flashVesperWorker.factory,
    ...(flashVesperCpuWorker
      ? {
          // Main-thread orchestration spawns CPU workers through the factory;
          // inside the orchestrating worker they spawn by URL, which must be same-origin.
          makeCpuWorker: flashVesperCpuWorker.factory,
          cpuWorkerUrl: flashVesperCpuWorker.url,
        }
      : {}),
  });
  const flashVesperBackend = createFlashVesperBackend(flashVesperAssets);
  // `<StudioWorkspace>` shares one `studioOptions` across tabs; omit `dispose` so
  // closing one tab does not tear down FlashVESPER for sibling tabs.
  const computeBackend: ComputeBackend = {
    simulateMap: (request) => flashVesperBackend.simulateMap!(request),
    fitToMap: (input, options) => flashVesperBackend.fitToMap!(input, options),
  };
  return {
    wasm: engines.scene.wasmUrl,
    surfaceEngine: withLazyBytes(engines.surface.wasmUrl, { makeWorker: surfaceWorker.factory }),
    metricsEngine: withLazyBytes(engines.metrics.wasmUrl, { makeWorker: metricsWorker.factory }),
    trajectoryEngine: withLazyBytes(engines.trajectory.wasmUrl, {
      makeWorker: trajectoryWorker.factory,
    }),
    crystallographyEngine: withLazyBytes(engines.crystallography.wasmUrl, {
      makeWorker: crystallographyWorker.factory,
    }),
    daqEngine: withLazyBytes(engines.daq.wasmUrl, {
      makeCpuWorker: daqCpuWorker.factory,
      cpuWorkerUrl: daqCpuWorker.url,
    }),
    computeBackend,
  };
}

type WithBytes<T> = T & { wasmUrl: string; wasmBytes: Promise<ArrayBuffer> };

/**
 * `wasmBytes` is a getter so the first access — when the engine actually starts — kicks
 * off the download; constructing the options object itself stays cheap. The URL stays on the
 * object because some engine helpers resolve `wasmUrl` before checking `wasmBytes`.
 */
function withLazyBytes<T extends object>(wasmUrl: string, assets: T): WithBytes<T> {
  const load = lazyWasmBytes(wasmUrl, "wasm engine");
  return Object.defineProperty({ ...assets, wasmUrl }, "wasmBytes", {
    enumerable: true,
    get: () => load(),
  }) as WithBytes<T>;
}
