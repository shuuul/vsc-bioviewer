# BioViewer

[![Version](https://vsmarketplacebadges.dev/version/shuuul.bioviewer.svg)](https://marketplace.visualstudio.com/items?itemName=shuuul.bioviewer)
[![Installs](https://vsmarketplacebadges.dev/installs/shuuul.bioviewer.svg)](https://marketplace.visualstudio.com/items?itemName=shuuul.bioviewer)
[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-yellow.svg)](LICENSE)
[![Pre-commit: prek](https://img.shields.io/badge/pre--commit-prek-blue)](https://github.com/j178/prek)

A powerful Visual Studio Code extension for visualizing biological structures and electron microscopy maps. Built on [MolStudio](https://www.npmjs.com/package/@molstudio/react) and its C++20/WASM scene engine, BioViewer brings advanced molecular visualization directly into your development environment.

![A cryo-EM map with its fitted model in BioViewer](docs/screenshots/em-map.jpeg)

## ✨ Key Features

- **🧭 Focused Workspace & Command Palette**: Objects list, per-object inspector, multi-tab workspace with camera-synced Split View, `Cmd+K` / `Ctrl+K` command palette with session script log, and VS Code light/dark theme & locale sync
- **🎨 Surfaces, Selections & Annotations**: 11 representations (including off-thread WASM Molecular & Gaussian surfaces), named selections & pocket zones, Coulombic ESP / lipophilicity MLP / external `.dx`/`.cube`/`.mrc` field mapping, 5-class non-covalent interactions, 3D distance/angle/dihedral measurements, and custom residue callout labels
- **🧬 Structure Analysis & Modeling**: US-align/TM-align superposition, WASM conformational morphing, biological assemblies, `.pdbqt`/`.sdf` docking pose browser & 3D Move Model, real-space Jiggle Fit, water finding/checking, pocket detection, 2D SVG ligand diagrams, XL-MS crosslinks, and validation metrics (pLDDT/PAE, Q-score/CC/FSC, lDDT/DockQ, stereochemistry, optional DAQ)
- **🧪 Cryo-EM & Crystallography**: FlashVESPER Mode B map fitting, RELION `.star`/CryoSPARC `.cs`/`.mrcs` 2D class browser & orientation diagnostics, Hide Dust, Color Zone/Sample/Radial, volume arithmetic & enclosed MW/SASA, MTZ/SF-CIF & PDBe X-ray 2Fo-Fc/Fo-Fc maps with dual contouring, symmetry mates, and Coot-style view
- **✂️ Clipping, Slices, Storyboards & Exports**: Camera Z-slab, 6 clipping planes with GPU solid interior capping, 2D/3D orthogonal volume slices, Saved Scenes & keyframe storyboards, MD trajectory playback (RMSD/RMSF/Rg), and publication PNG/TIFF/JPEG (with auto-derived colorbars), MP4/WebM, 3D geometry, and Blender exports
- **🌐 Remote SSH & Broad Format Support**: Streams raw/gzipped bytes over SSH, opens standard structures, volumes, trajectories, `.cmm` markers, and sandboxed read-only PyMOL `.pse` sessions, and fetches from PDB, X-ray Density, AlphaFold DB, EMDB, PubChem, PDB CCD, SMILES 3D, and ESM Atlas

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

| Command                                   | Description                                                                                                            |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `BioViewer: Open Structure from Database` | Load from PDB, X-ray Density, AlphaFold DB, EMDB, PubChem, PDB CCD, SMILES 3D, or ESM Atlas into the active viewer tab |
| `BioViewer: Open Files`                   | Open selected files in the active viewer tab                                                                           |
| `BioViewer: Open Folder`                  | Load all supported files from a directory into the active viewer tab                                                   |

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
| **Sessions**              | `.pse` (sandboxed read-only PyMOL sessions)                                                                   |
| **MolViewSpec**           | `.mvsj`, `.mvsx` (MolViewSpec v1 JSON and self-contained ZIP archives)                                        |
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
- **Compressed Transfer**: Uncompressed files at or above 16 KiB are gzipped on the remote host before they cross the network
- **Large File Handling**: Files are passed to the viewer as raw bytes, without base64 re-encoding

Structure and map data is rendered on your local machine — GPU rendering cannot run on the remote host — so file bytes cross the network once and analysis (validation metrics, FlashVESPER fitting, surface extraction) currently computes locally in the viewer as well. Offloading heavy compute back to the remote host is planned as future work.

## ⚙️ Requirements

- Visual Studio Code ^1.150.0
- Modern web browser (WebGL2, or WebGPU where available)

## 🙏 Acknowledgments

This extension was inspired by [molstar/VSCoding-Sequence](https://github.com/molstar/VSCoding-Sequence).

**Key Dependencies:**

- **[MolStudio](https://www.npmjs.com/package/@molstudio/react)** - The viewer interface and C++20/WASM molecular visualization engine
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

[MIT + NO CLAUDE License (MITNC-1.0)](http://www.mitnc.com/) - see [LICENSE](LICENSE) for details.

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
