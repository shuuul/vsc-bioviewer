import * as assert from "assert";
import { buildFileFilters, getFileConfig, isSupportedFileName } from "../../commands/fileTypes";
import { REMOTE_GZIP_MIN_BYTES, shouldCompressForRemote } from "../../shared/remoteTransfer";

suite("BioViewer File Types Test Suite", () => {
  test("Should recognize CMM marker files", () => {
    assert.deepStrictEqual(getFileConfig("sites.cmm"), {
      command: "loadMarkers",
      format: "cmm",
      label: "sites",
      isCompressed: false,
    });
    assert.deepStrictEqual(getFileConfig("sites.cmm.gz"), {
      command: "loadMarkers",
      format: "cmm",
      label: "sites",
      isCompressed: true,
    });
  });

  test("Should select the native parser for each small molecule format", () => {
    for (const [extension, format] of [
      ["sdf", "sdf"],
      ["sd", "sdf"],
      ["mol", "mol"],
      ["mol2", "mol2"],
      ["pdbqt", "pdbqt"],
    ]) {
      for (const suffix of [
        `.${extension}`,
        `.${extension}.gz`,
        `.${extension.toUpperCase()}.GZ`,
      ]) {
        const config = getFileConfig(`ligand${suffix}`);
        assert.strictEqual(config?.format, format);
        assert.strictEqual(config?.command, "loadStructure");
        assert.strictEqual(config?.label, "ligand");
      }
    }
  });

  test("Should expose marker and session file filters", () => {
    assert.deepStrictEqual(buildFileFilters()["Marker Files"], ["cmm", "cmm.gz"]);
    assert.deepStrictEqual(buildFileFilters()["Session Files"], ["pse", "pse.gz"]);
    assert.deepStrictEqual(getFileConfig("scene.pse"), {
      command: "loadPymolSession",
      format: "pse",
      label: "scene",
      isCompressed: false,
    });
    assert.deepStrictEqual(getFileConfig("scene.pse.gz"), {
      command: "loadPymolSession",
      format: "pse",
      label: "scene",
      isCompressed: true,
    });
  });

  test("Should recognize MolViewSpec scenes and expose their filters", () => {
    for (const format of ["mvsj", "mvsx"]) {
      for (const suffix of [`.${format}`, `.${format}.gz`, `.${format.toUpperCase()}.GZ`]) {
        assert.deepStrictEqual(getFileConfig(`scene${suffix}`), {
          command: "loadMolViewSpec",
          format,
          label: "scene",
          isCompressed: suffix.toLowerCase().endsWith(".gz"),
        });
      }
    }
    assert.deepStrictEqual(buildFileFilters()["MolViewSpec Files"], [
      "mvsj",
      "mvsj.gz",
      "mvsx",
      "mvsx.gz",
    ]);
    assert.ok(isSupportedFileName("scene.mvsj"));
    assert.ok(isSupportedFileName("SCENE.MVSX.GZ"));
  });

  test("Should classify volume and crystallographic data files", () => {
    for (const [extension, format] of [
      ["dsn6", "dsn6"],
      ["brix", "dsn6"],
      ["cube", "cube"],
      ["cub", "cube"],
      ["dx", "dx"],
      ["dscif", "dscif"],
      ["mtz", "mtz"],
      ["sfcif", "sfcif"],
      ["sf", "sfcif"],
    ]) {
      const config = getFileConfig(`density.${extension}.gz`);
      assert.strictEqual(config?.command, "loadVolume", extension);
      assert.strictEqual(config?.format, format, extension);
      assert.strictEqual(config?.label, "density", extension);
      assert.strictEqual(config?.isCompressed, true, extension);
    }
    assert.deepStrictEqual(buildFileFilters()["Volume & Density Maps"], [
      "map",
      "map.gz",
      "mrc",
      "mrc.gz",
      "ccp4",
      "ccp4.gz",
      "dsn6",
      "dsn6.gz",
      "brix",
      "brix.gz",
      "cube",
      "cube.gz",
      "cub",
      "cub.gz",
      "dx",
      "dx.gz",
      "dscif",
      "dscif.gz",
      "mtz",
      "mtz.gz",
      "sfcif",
      "sfcif.gz",
      "sf",
      "sf.gz",
    ]);
  });

  test("Should classify PQR and LAMMPS structure files", () => {
    for (const [extension, format] of [
      ["pqr", "pqr"],
      ["data", "lammps_data"],
      ["lammps", "lammps_data"],
      ["lammpsdata", "lammps_data"],
    ]) {
      const config = getFileConfig(`structure.${extension}`);
      assert.strictEqual(config?.command, "loadStructure", extension);
      assert.strictEqual(config?.format, format, extension);
    }
  });

  test("Should recognize supported file names including gzip", () => {
    assert.ok(isSupportedFileName("structure.pdb"));
    assert.ok(isSupportedFileName("STRUCTURE.PDB.GZ"));
    assert.ok(isSupportedFileName("map.mrc.gz"));
    assert.ok(isSupportedFileName("density.mtz"));
    assert.ok(isSupportedFileName("structure-factor.sf.gz"));
    assert.ok(isSupportedFileName("workspace.pse"));
    assert.ok(isSupportedFileName("workspace.pse.gz"));
    assert.ok(!isSupportedFileName("notes.txt"));
    assert.ok(!isSupportedFileName("pdb"));
  });
});

suite("BioViewer Remote Transfer Test Suite", () => {
  test("Uncompressed files >= 16 KiB compress only in remote sessions", () => {
    const threshold = REMOTE_GZIP_MIN_BYTES;
    // Local sessions never compress: compute and display both happen locally anyway.
    assert.strictEqual(shouldCompressForRemote(undefined, false, 4 * threshold), false);
    assert.strictEqual(shouldCompressForRemote("", false, 4 * threshold), false);
    // Remote sessions compress uncompressed payloads at or above 16 KiB crossing the network.
    assert.strictEqual(shouldCompressForRemote("ssh-remote", false, 4 * threshold), true);
    assert.strictEqual(shouldCompressForRemote("ssh-remote", false, threshold), true);
    // Small files and already-compressed inputs go as-is.
    assert.strictEqual(shouldCompressForRemote("ssh-remote", false, threshold - 1), false);
    assert.strictEqual(shouldCompressForRemote("ssh-remote", true, 4 * threshold), false);
  });
});
