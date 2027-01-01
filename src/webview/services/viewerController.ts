import type {
  CoordinatesFormat,
  MarkerSet,
  MolStudio,
  StructureFormat,
  TrajectoryModelFormat,
  VolumeFormat,
} from "@molstudio/core";
import type {
  FileLoad,
  LoadMessage,
  TrajectoryPartLoad,
  WebviewToExtensionMessage,
} from "../../shared/webviewProtocol";
import { parseCmmMarkerSets } from "./cmmMarkers";
import { getErrorMessage } from "../../shared/errors";

type Reporter = (message: WebviewToExtensionMessage) => void;

/** The MolStudio loading surface the viewer queue runs against. */
export type ViewerBackend = Pick<
  MolStudio,
  | "loadPdb"
  | "loadAlphaFoldDb"
  | "loadEmdb"
  | "loadXrayDensity"
  | "loadPubChem"
  | "loadPdbCcd"
  | "loadSmiles"
  | "loadEsmAtlas"
  | "loadStructure"
  | "loadVolume"
  | "loadMarkers"
  | "loadPymolSession"
  | "loadMolViewSpec"
  | "loadTrajectory"
>;

/**
 * Runs extension load requests against one viewer one at a time and settles each with a
 * `loadResult`. The backend may resolve asynchronously: workspace tabs mount their viewer
 * after React renders them, and closing the tab rejects with `error` so queued loads fail
 * loudly instead of hanging.
 */
export class ViewerController {
  private readonly queue: LoadMessage[] = [];
  private processing = false;
  private backend: ViewerBackend | null = null;
  private backendError: Error | null = null;
  private disposed = false;
  private running: { requestId: string; label: string } | null = null;

  constructor(
    backend: ViewerBackend | Promise<ViewerBackend>,
    private readonly report: Reporter,
    private readonly tabId?: string,
  ) {
    if (backend instanceof Promise) {
      backend.then(
        (viewer) => {
          this.backend = viewer;
          void this.processQueue();
        },
        (cause: unknown) => {
          this.backendError = cause instanceof Error ? cause : new Error(String(cause));
          void this.processQueue();
        },
      );
    } else {
      this.backend = backend;
    }
  }

  enqueue(message: LoadMessage): void {
    this.queue.push(message);
    void this.processQueue();
  }

  /**
   * Fails everything still owed to this controller: queued requests settle immediately and
   * the request in flight is reported as failed without waiting for its promise — the viewer
   * is gone, so whatever the promise eventually returns can no longer be observed. A stalled
   * backend (e.g. a network fetch with no abort signal) must not hold the host command open.
   */
  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    const error = "the viewer tab was closed";
    if (this.running) {
      this.reportResult(this.running.requestId, {
        success: false,
        error: `Failed to load ${this.running.label}: ${error}`,
      });
      this.running = null;
    }
    while (this.queue.length > 0) {
      const message = this.queue.shift()!;
      this.reportResult(message.requestId, {
        success: false,
        error: `Failed to load ${messageLabel(message)}: ${error}`,
      });
    }
  }

  private reportResult(
    requestId: string,
    result: { success: true } | { success: false; error: string },
  ): void {
    this.report({
      command: "loadResult",
      requestId,
      ...result,
      ...(this.tabId ? { tabId: this.tabId } : {}),
    });
  }

  private async processQueue(): Promise<void> {
    if (this.processing) {
      return;
    }
    this.processing = true;
    try {
      while (this.queue.length > 0) {
        const message = this.queue.shift()!;
        if (this.disposed) {
          // dispose() already reported everything still queued; nothing left to do.
          return;
        }
        if (this.backendError) {
          this.reportResult(message.requestId, {
            success: false,
            error: `Failed to load ${messageLabel(message)}: the viewer tab closed before it started (${this.backendError.message})`,
          });
          continue;
        }
        if (!this.backend) {
          // The viewer is still mounting; requeue and retry once it resolves.
          this.queue.unshift(message);
          return;
        }
        const label = messageLabel(message);
        this.running = { requestId: message.requestId, label };
        try {
          const info = await this.load(this.backend, message);
          if (this.disposed) {
            // dispose() already reported this request; the viewer's result arrived too late.
            return;
          }
          this.report({ command: "info", info });
          this.reportResult(message.requestId, { success: true });
        } catch (error) {
          if (this.disposed) {
            return;
          }
          this.reportResult(message.requestId, { success: false, error: getErrorMessage(error) });
        } finally {
          this.running = null;
        }
      }
    } finally {
      this.processing = false;
    }
  }

  /** Loads one request and returns the log line for the extension. */
  private async load(viewer: ViewerBackend, message: LoadMessage): Promise<string> {
    switch (message.command) {
      case "loadPdb":
        await this.withContext(`PDB ${message.accession}`, () => viewer.loadPdb(message.accession));
        return `Loaded PDB: ${message.accession}`;
      case "loadAlphaFoldDb":
        await this.withContext(`AlphaFoldDB ${message.accession}`, () =>
          viewer.loadAlphaFoldDb(message.accession),
        );
        return `Loaded AlphaFoldDB: ${message.accession}`;
      case "loadEmdb":
        await this.withContext(`EMDB ${message.accession}`, () =>
          viewer.loadEmdb(message.accession),
        );
        return `Loaded EMDB: ${message.accession}`;
      case "loadXrayDensity":
        await this.withContext(`X-ray density ${message.accession}`, () =>
          viewer.loadXrayDensity(message.accession, { includeStructure: true }),
        );
        return `Loaded X-ray density: ${message.accession}`;
      case "loadPubChem":
        await this.withContext(`PubChem ${message.accession}`, () =>
          viewer.loadPubChem(message.accession),
        );
        return `Loaded PubChem: ${message.accession}`;
      case "loadPdbCcd":
        await this.withContext(`PDB CCD ${message.accession}`, () =>
          viewer.loadPdbCcd(message.accession),
        );
        return `Loaded PDB CCD: ${message.accession}`;
      case "loadSmiles":
        await this.withContext(`SMILES ${message.accession}`, () =>
          viewer.loadSmiles(message.accession),
        );
        return `Loaded SMILES: ${message.accession}`;
      case "loadEsmAtlas":
        await this.withContext(`ESM Atlas ${message.accession}`, () =>
          viewer.loadEsmAtlas(message.accession),
        );
        return `Loaded ESM Atlas: ${message.accession}`;
      case "loadStructure": {
        // Every structure format BioViewer opens is text, so decode it before handing it to MolStudio.
        const data = await this.decodeText(message);
        await this.withContext(`structure ${message.label}`, () =>
          viewer.loadStructure({
            data,
            label: message.label,
            format: message.format as StructureFormat,
          }),
        );
        return `Loaded structure: ${message.label}`;
      }
      case "loadVolume": {
        // MolStudio reads text SF-CIF through the CIF text parser; passing bytes would
        // send it through the BinaryCIF parser and fail.
        const data =
          message.format === "sfcif" ? await this.decodeText(message) : await this.decode(message);
        await this.withContext(`volume ${message.label}`, () =>
          viewer.loadVolume({ data, label: message.label, format: message.format as VolumeFormat }),
        );
        return `Loaded volume: ${message.label}`;
      }
      case "loadMarkers":
        return this.withContext(`markers ${message.label}`, () =>
          this.loadMarkers(viewer, message),
        );
      case "loadPymolSession": {
        const data = await this.decode(message);
        await this.withContext(`PyMOL session ${message.label}`, () =>
          viewer.loadPymolSession({ data, label: message.label }),
        );
        return `Loaded PyMOL session: ${message.label}`;
      }
      case "loadMolViewSpec": {
        const data =
          message.format === "mvsj" ? await this.decodeText(message) : await this.decode(message);
        await this.withContext(`MolViewSpec ${message.label}`, () =>
          viewer.loadMolViewSpec(data, { label: message.label }),
        );
        return `Loaded MolViewSpec: ${message.label}`;
      }
      case "loadTrajectory": {
        const modelData = await this.decodePart(message.model);
        const coordData = await this.decodePart(message.coordinates);
        await this.withContext(`trajectory ${message.label}`, () =>
          viewer.loadTrajectory({
            model: {
              data: modelData,
              label: message.model.label,
              format: message.model.format as TrajectoryModelFormat,
            },
            coordinates: {
              data: coordData,
              label: message.coordinates.label,
              format: message.coordinates.format as CoordinatesFormat,
            },
          }),
        );
        return `Loaded trajectory: ${message.label}`;
      }
    }
  }

  private async withContext<T>(what: string, run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      throw new Error(`Failed to load ${what}: ${getErrorMessage(error)}`);
    }
  }

  private async decode(message: FileLoad): Promise<Uint8Array<ArrayBuffer>> {
    // postMessage hands over a copy, so the bytes are always backed by a plain ArrayBuffer.
    const bytes = message.data as Uint8Array<ArrayBuffer>;
    if (!message.isCompressed) {
      return bytes;
    }
    this.report({ command: "debug", message: "decompressing gzip content in webview" });
    return gunzip(bytes);
  }

  private async decodeText(message: FileLoad): Promise<string> {
    return new TextDecoder().decode(await this.decode(message));
  }

  private async decodePart(part: TrajectoryPartLoad): Promise<string | Uint8Array<ArrayBuffer>> {
    let bytes = part.data as Uint8Array<ArrayBuffer>;
    if (part.isCompressed) {
      this.report({ command: "debug", message: "decompressing gzip content in webview" });
      bytes = await gunzip(bytes);
    }
    return part.isBinary ? bytes : new TextDecoder().decode(bytes);
  }

  /** Loads each marker_set of a CMM file as its own object, so sets show, hide and restyle separately. */
  private async loadMarkers(viewer: ViewerBackend, message: FileLoad): Promise<string> {
    const markerSets = parseCmmMarkerSets(await this.decodeText(message), message.label);
    for (const markerSet of markerSets) {
      await viewer.loadMarkers(markerSet);
    }
    return `Loaded markers: ${message.label} (${describeMarkerSets(markerSets)})`;
  }
}

function messageLabel(message: LoadMessage): string {
  return "label" in message ? message.label : message.accession;
}

function describeMarkerSets(markerSets: MarkerSet[]): string {
  const markers = markerSets.reduce((total, markerSet) => total + markerSet.markers.length, 0);
  const links = markerSets.reduce((total, markerSet) => total + markerSet.links.length, 0);
  const counts = `${markers} marker(s), ${links} link(s)`;
  return markerSets.length === 1 ? counts : `${markerSets.length} marker sets, ${counts}`;
}

async function gunzip(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
