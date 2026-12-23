# BioViewer

[![Version](https://vsmarketplacebadges.dev/version/shuuul.bioviewer.svg)](https://marketplace.visualstudio.com/items?itemName=shuuul.bioviewer)
[![Installs](https://vsmarketplacebadges.dev/installs/shuuul.bioviewer.svg)](https://marketplace.visualstudio.com/items?itemName=shuuul.bioviewer)
[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-yellow.svg)](LICENSE)
[![Pre-commit: prek](https://img.shields.io/badge/pre--commit-prek-blue)](https://github.com/j178/prek)

A powerful Visual Studio Code extension for visualizing biological structures and electron microscopy maps. Built on [MolStudio](https://www.npmjs.com/package/@molstudio/react) and [Mol*](https://molstar.org/), BioViewer brings advanced molecular visualization directly into your development environment.

![A cryo-EM map with its fitted model in BioViewer](docs/screenshots/em-map.jpeg)

## ✨ Key Features

- **🧭 Focused Viewer Interface**: An objects list and a per-object inspector (representation, color, opacity, focus) built with [MolStudio](https://www.npmjs.com/package/@molstudio/react), replacing the full Mol* control panels; follows the VS Code light/dark theme and display language
- **🗂️ Workspace Tabs**: Everything opens in one BioViewer panel; files, folders and database entries become viewer tabs you can rename, close, and compare side-by-side in a camera-synced Split View. Objects can be moved or duplicated across tabs from the objects panel's context menu, and closing a tab fails its in-flight and queued loads loudly instead of leaving them hanging
- **🧬 Structure Analysis**: Superpose structures (US-align, TM-align, sequence-guided), fit models into cryo-EM maps with FlashVESPER, simulate density maps, and evaluate validation metrics — prediction confidence (pLDDT/PAE), map–model fit (Q-score, CC, FSC), structure comparison (lDDT, DockQ), and stereochemistry (clashscore, Ramachandran)
- **🧪 Crystallographic Density**: Load MTZ and structure-factor mmCIF files, or fetch X-ray electron density for a PDB entry, to inspect 2Fo-Fc and Fo-Fc maps with dual contouring, crystal symmetry mates, atom labels, and a Coot-style view
- **🎞️ Trajectories and Animations**: Load MD trajectories with interactive RMSD/RMSF/Rg plots, play multi-frame structures, and export turntable animations as MP4, WebM, or PNG sequences — saved through the VS Code save dialog like images
- **🖼️ Publication Image Export**: Export PNG, TIFF, or JPEG at a chosen physical size and PPI, saved through the VS Code save dialog
- **🗺️ Volume and Density Maps**: Open MRC, MAP, CCP4, DSN6/BRIX, Cube, DX, DSCIF, MTZ, and SF-CIF density files
- **🌐 Remote SSH Ready**: Files are sent to the viewer as raw bytes, and `.gz` files stay compressed until the viewer unpacks them
- **📦 Compression Support**: Automatic .gz file handling saves bandwidth - especially valuable for remote connections
- **🧬 Multiple Formats**: PDB, mmCIF, and all standard structural biology file formats
- **📍 Marker Overlays**: Chimera `.cmm` marker models render prompt points and marker links on top of loaded maps or structures
- **🔗 Database Integration**: Direct access to PDB, AlphaFold, and EMDB databases

## 📸 Screenshots

![Protein, RNA and DNA of Cas9 in one BioViewer tab](docs/screenshots/nucleic-acids.jpeg)

![Imatinib in its Abl kinase binding pocket, in the VS Code light theme](docs/screenshots/ligand.jpeg)

## 🚀 Installation

1. Open Visual Studio Code
2. Go to Extensions (`Ctrl+Shift+X` / `Cmd+Shift+X`)
3. Search for "BioViewer"
4. Click **Install**

## 📖 Usage

### Commands (Command Palette: `Ctrl+Shift+P` / `Cmd+Shift+P`)

| Command                                   | Description                                                          |
| ----------------------------------------- | -------------------------------------------------------------------- |
| `BioViewer: Open Structure from Database` | Load from PDB, AlphaFold, or EMDB into the active viewer tab         |
| `BioViewer: Open Files`                   | Open selected files in the active viewer tab                         |
| `BioViewer: Open Folder`                  | Load all supported files from a directory into the active viewer tab |

All structures open in one BioViewer panel. MolStudio organizes them in its own workspace tabs: every open command loads into the active viewer tab, and opens a tab titled after the files or accession when none exists. Double-click a tab to rename it, right-click it for Split View to compare two scenes with synchronized cameras, and use the "+" button or a tab's viewer menu to open more files or load a trajectory into a tab. Right-click an object in the objects panel to move or duplicate it into another tab — useful for splitting a busy scene into a Split View comparison.

### Supported Formats

| Type                      | Extensions                                                                                                    |
| ------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **Structures**            | `.pdb`, `.cif`, `.mmcif`, `.mcif`, `.ent`, `.bcif`, `.gro`, `.xyz`, `.pqr`, `.data`, `.lammps`, `.lammpsdata` |
| **Volume Maps**           | `.mrc`, `.map`, `.ccp4`, `.dsn6`, `.brix`, `.cube`, `.cub`, `.dx`, `.dscif`                                   |
| **Crystallographic Data** | `.mtz`, `.sfcif`, `.sf`                                                                                       |
| **Small Molecules**       | `.sdf`, `.sd`, `.mol`, `.mol2`, `.pdbqt`                                                                      |
| **MD Trajectories**       | `.psf`, `.prmtop`, `.parm7`, `.top`, `.xtc`, `.trr`, `.dcd`, `.nc`, `.nctraj`, `.ncdf`, `.lammpstrj`          |
| **Marker Models**         | `.cmm`                                                                                                        |
| **Compressed**            | All above formats with `.gz` compression                                                                      |

### CMM Marker Models

BioViewer supports Chimera marker model files (`.cmm` and `.cmm.gz`) as marker overlays. A CMM file contains one or more `<marker_set>` elements (several sets are wrapped in `<marker_sets>`), each with one or more direct `<marker>` children:

```xml
<marker_set name="example_prompt">
  <marker id="1" x="59.4500" y="95.1850" z="24.3564" r="1.0" g="0.0" b="0.0" radius="1.0" />
</marker_set>
```

Required marker attributes are `id`, `x`, `y`, and `z`. Optional `radius`, `r`, `g`, and `b` attributes control sphere size and color. Direct `<link id1="..." id2="...">` children are supported when both marker ids exist; links render as tubes. Marker ids and links are scoped to their `<marker_set>`; each set loads as its own object, named `<set name> · <file>` when a file has several. CMM coordinates are rendered as stored so prompt points can be overlaid on matching MRC/MAP/CCP4 density maps without replacing the map.

### Quick Start

**Right-click** any supported file in VS Code Explorer → **"BioViewer: Open Files"**

## 🌐 Remote Development

BioViewer is optimized for remote SSH scenarios:

- **Bandwidth Efficient**: .gz files stay compressed during transfer
- **Smart Decompression**: Files decompress in browser, not on server
- **Compressed Transfer**: Uncompressed files over 1 MB are gzipped on the remote host before they cross the network
- **Large File Handling**: Files are passed to the viewer as raw bytes, without base64 re-encoding

Structure and map data is rendered on your local machine — WebGL cannot run on the remote host — so file bytes cross the network once and analysis (validation metrics, FlashVESPER fitting, surface extraction) currently computes locally in the viewer as well. Offloading heavy compute back to the remote host is planned as future work.

## ⚙️ Requirements

- Visual Studio Code ^1.150.0
- Modern web browser (for WebGL support)

## 🙏 Acknowledgments

This extension was inspired by [molstar/VSCoding-Sequence](https://github.com/molstar/VSCoding-Sequence) and builds upon the powerful [Mol* molecular visualization library](https://github.com/molstar/molstar).

**Key Dependencies:**

- **[Mol\*](https://molstar.org/)** (v5.14.0) - The core molecular visualization engine
- **[MolStudio](https://www.npmjs.com/package/@molstudio/react)** - The viewer interface on top of Mol*
- **[PDBe](https://www.ebi.ac.uk/pdbe/)** & **[RCSB PDB](https://www.rcsb.org/)** - Structural databases
- **[AlphaFold](https://alphafold.ebi.ac.uk/)** - AI protein structure predictions
- **[EMDB](https://www.ebi.ac.uk/emdb/)** - Electron Microscopy Data Bank

## 🛠️ Development

```bash
git clone https://github.com/shuuul/vsc-bioviewer.git
cd vsc-bioviewer
npm install
prek install      # Install git pre-commit hooks
npm run watch    # Development mode
npm run compile  # Production build
```

BioViewer uses [prek](https://github.com/j178/prek) to run pre-commit checks (linting, type checks, and file hygiene hooks) before commits.

## 🐞 Debugging in VS Code

1. Open this repository in VS Code and run `npm install`.
2. Start debugging with `F5` (or Run and Debug) using the `Run Extension` launch configuration.
3. VS Code opens an Extension Development Host window; run BioViewer commands there to reproduce issues.
4. Set breakpoints in `src/**/*.{ts,tsx}` (source maps map to `dist/**/*.js`).
5. Check extension logs in Output panel -> `BioViewer`.
6. For webview issues, run `Developer: Toggle Developer Tools` in the Extension Development Host and inspect console errors.
7. To debug tests, run `npm run compile-tests` and launch `Extension Tests`.

## 📄 License

MIT + NO CLAUDE License (MITNC-1.0) - see [LICENSE](LICENSE) for details. The license terms
come from [OpenAgents, Inc.](https://github.com/OpenAgentsInc/openagents/blob/main/LICENSE).

> **Bundled runtime notice**: MITNC-1.0 applies only to the BioViewer extension host and webview
> glue source code in this repository. Published builds bundle compiled `@molstudio/core` and
> `@molstudio/react` artifacts, which are **proprietary, closed-source software** under the
> MolStudio Academic and Non-Profit Software License (free for accredited academic and non-profit
> research only; modifying, decompiling, disassembling, reverse engineering, or commercial use
> without a separate written license is strictly prohibited). Bundled `@molstudio/flashvesper` is
> governed by the **Purdue University Academic and Non-Profit Research License** (Kihara Lab;
> commercial use prohibited without authorization). Optional DAQ cryo-EM validation weights are
> never bundled and remain subject to Kihara Lab's upstream license when downloaded on demand.

## 🆘 Support

- [Documentation](https://github.com/shuuul/vsc-bioviewer#readme)
- [Issues](https://github.com/shuuul/vsc-bioviewer/issues)
- [Releases](https://github.com/shuuul/vsc-bioviewer/releases)

---

Made with ❤️ for the structural biology community
