import * as vscode from "vscode";
import { BioViewerPanel } from "../panels/BioViewerPanel";
import type { DatabaseCommand } from "../shared/webviewProtocol";

interface DatabaseConfig {
  placeholder: string;
  command: DatabaseCommand;
}

const DATABASE_CONFIG: Record<string, DatabaseConfig> = {
  PDB: { placeholder: "Enter PDB ID (e.g. 6giq)", command: "loadPdb" },
  "X-ray Density (PDB)": {
    placeholder: "Enter PDB ID for 2Fo-Fc / Fo-Fc maps (e.g. 1cbs)",
    command: "loadXrayDensity",
  },
  "AlphaFoldDB (UniProt)": {
    placeholder: "Enter UniProt ID (e.g. P68871)",
    command: "loadAlphaFoldDb",
  },
  EMDB: { placeholder: "Enter EMDB ID (e.g. 1234)", command: "loadEmdb" },
  "PubChem (CID / Name)": {
    placeholder: "Enter PubChem CID or name (e.g. 2244 or aspirin)",
    command: "loadPubChem",
  },
  "PDB CCD (Ligand Code)": {
    placeholder: "Enter 3-letter CCD code (e.g. ATP, HEM)",
    command: "loadPdbCcd",
  },
  "SMILES (3D Conformer)": {
    placeholder: "Enter SMILES string (e.g. CC(=O)Oc1ccccc1C(=O)O)",
    command: "loadSmiles",
  },
  "ESM Atlas (MGnify ID)": {
    placeholder: "Enter ESM Atlas MGnify ID (e.g. MGYP001480526517)",
    command: "loadEsmAtlas",
  },
};

export async function openFromDatabase(
  context: vscode.ExtensionContext,
  outputChannel: vscode.OutputChannel,
): Promise<void> {
  outputChannel.appendLine("Opening structure from database");

  const options = Object.keys(DATABASE_CONFIG);
  const selection = await vscode.window.showQuickPick(options, {
    placeHolder: "Select database type",
  });

  if (!selection) {
    outputChannel.appendLine("user cancelled database selection");
    return;
  }

  outputChannel.appendLine(`user selected: ${selection}`);

  const config = DATABASE_CONFIG[selection];
  if (!config) {
    throw new Error(`Unknown database selection: ${selection}`);
  }

  const accession = (
    await vscode.window.showInputBox({
      placeHolder: config.placeholder,
      prompt: `Enter the ${selection} identifier`,
    })
  )?.trim();

  if (!accession) {
    outputChannel.appendLine("user cancelled or entered empty accession");
    return;
  }

  outputChannel.appendLine(`user entered accession: ${accession}`);

  const panel = BioViewerPanel.getOrCreate(context, outputChannel);

  outputChannel.appendLine(`loading ${selection} structure: ${accession}`);
  await panel.loadContent({
    command: config.command,
    accession,
    target: {
      mode: "current",
      batchId: `batch-database-${accession}-${Date.now()}`,
      tabTitle: `${selection}: ${accession}`,
    },
  });
  outputChannel.appendLine(`loaded ${selection} structure: ${accession}`);
}
