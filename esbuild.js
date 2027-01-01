const esbuild = require("esbuild");
const fs = require("fs");
const path = require("path");

const production = process.argv.includes("--production");
const watch = process.argv.includes("--watch");

/**
 * @param {string} buildName
 * @returns {import('esbuild').Plugin}
 */
function createProblemMatcherPlugin(buildName) {
  return {
    name: `esbuild-problem-matcher-${buildName}`,
    setup(build) {
      build.onStart(() => {
        console.log(`[watch] ${buildName} build started`);
      });
      build.onEnd((result) => {
        result.errors.forEach(({ text, location }) => {
          console.error(`✘ [ERROR] ${text}`);
          if (location) {
            console.error(`    ${location.file}:${location.line}:${location.column}:`);
          }
        });
        console.log(`[watch] ${buildName} build finished`);
      });
    },
  };
}

const copyResourcesPlugin = {
  name: "copy-resources-plugin",
  setup(build) {
    build.onEnd(() => {
      const resourcesSrcDir = path.join(__dirname, "resources");
      const resourcesDestDir = path.join(__dirname, "dist", "resources");
      fs.mkdirSync(resourcesDestDir, { recursive: true });
      fs.cpSync(resourcesSrcDir, resourcesDestDir, { recursive: true });
      console.log("Copied resources to dist/resources/");
    });
  },
};

/** The wasm engines the studio viewer fetches; they are copied to dist/assets/. */
const MOLSTUDIO_CORE_WASM_ENGINES = [
  "molstudio-scene.wasm",
  "molstudio-wasm-engine.wasm",
  "molstudio-metrics.wasm",
  "molstudio-trajectory.wasm",
  "molstudio-crystallography.wasm",
  "molstudio-daq.wasm",
];

const copyMolstudioWasmPlugin = {
  name: "copy-molstudio-wasm-plugin",
  setup(build) {
    build.onEnd(() => {
      const coreSourceDir = path.join(
        __dirname,
        "node_modules",
        "@molstudio",
        "core",
        "dist",
        "assets",
      );
      const flashvesperSourceDir = path.join(
        __dirname,
        "node_modules",
        "@molstudio",
        "flashvesper",
        "dist",
        "assets",
      );
      const destDir = path.join(__dirname, "dist", "assets");
      fs.mkdirSync(destDir, { recursive: true });
      for (const file of MOLSTUDIO_CORE_WASM_ENGINES) {
        fs.copyFileSync(path.join(coreSourceDir, file), path.join(destDir, file));
      }
      fs.copyFileSync(
        path.join(flashvesperSourceDir, "molstudio-flashvesper.wasm"),
        path.join(destDir, "molstudio-flashvesper.wasm"),
      );
      console.log("Copied the MolStudio wasm engines to dist/assets/");
    });
  },
};

const WEBVIEW_TEMPLATE = "bioviewer.html";

/**
 * @type {import('esbuild').Plugin}
 */
const copyHtmlPlugin = {
  name: "copy-html-plugin",
  setup(build) {
    build.onEnd(() => {
      const destDir = path.join(__dirname, "dist", "webview");
      fs.mkdirSync(destDir, { recursive: true });
      fs.copyFileSync(
        path.join(__dirname, "src", "webview", WEBVIEW_TEMPLATE),
        path.join(destDir, WEBVIEW_TEMPLATE),
      );
      console.log("Copied the webview template to dist/webview/");
    });
  },
};

async function main() {
  const extensionContext = await esbuild.context({
    entryPoints: ["src/extension.ts"],
    bundle: true,
    format: "cjs",
    minify: production,
    sourcemap: !production,
    sourcesContent: false,
    platform: "node",
    outfile: "dist/extension.js",
    external: ["vscode"],
    logLevel: "silent",
    plugins: [
      createProblemMatcherPlugin("extension"),
      copyHtmlPlugin,
      copyResourcesPlugin,
      copyMolstudioWasmPlugin,
    ],
  });

  // The studio viewer starts these workers with `new Worker(url, { type: "module" })`;
  // bundling each keeps it a single file that imports nothing at runtime.
  const studioWorkerContext = await esbuild.context({
    entryPoints: {
      "molstudio-worker": path.join(
        __dirname,
        "node_modules",
        "@molstudio",
        "core",
        "dist",
        "compute",
        "worker.js",
      ),
      "molstudio-metrics-worker": path.join(
        __dirname,
        "node_modules",
        "@molstudio",
        "core",
        "dist",
        "compute",
        "metrics-worker.js",
      ),
      "molstudio-flashvesper-worker": path.join(
        __dirname,
        "node_modules",
        "@molstudio",
        "flashvesper",
        "dist",
        "flashvesper-worker.js",
      ),
      "molstudio-flashvesper-cpu-worker": path.join(
        __dirname,
        "node_modules",
        "@molstudio",
        "flashvesper",
        "dist",
        "flashvesper-cpu-worker.js",
      ),
      "molstudio-trajectory-worker": path.join(
        __dirname,
        "node_modules",
        "@molstudio",
        "core",
        "dist",
        "compute",
        "trajectory-worker.js",
      ),
      "molstudio-crystallography-worker": path.join(
        __dirname,
        "node_modules",
        "@molstudio",
        "core",
        "dist",
        "compute",
        "crystallography-worker.js",
      ),
      "molstudio-daq-cpu-worker": path.join(
        __dirname,
        "node_modules",
        "@molstudio",
        "core",
        "dist",
        "compute",
        "daq-cpu-worker.js",
      ),
    },
    bundle: true,
    format: "esm",
    minify: production,
    sourcemap: !production,
    sourcesContent: false,
    platform: "browser",
    target: ["es2022"],
    outdir: "dist/webview",
    logLevel: "silent",
    plugins: [createProblemMatcherPlugin("studio workers")],
  });

  const webviewContext = await esbuild.context({
    // The harness is a test-only entry: the vscode-test suite drives a real MolStudio through it.
    entryPoints: {
      app: "src/webview/main.tsx",
      harness: "src/webview/harness.ts",
    },
    bundle: true,
    format: "iife",
    minify: production,
    sourcemap: !production,
    platform: "browser",
    target: ["es2022"],
    outdir: "dist/webview",
    logLevel: "silent",
    plugins: [createProblemMatcherPlugin("webview")],
    // MolStudio's internal staging helpers resolve the default wasm path against
    // `import.meta.url`. The IIFE bundle has no module URL, so capture the script URL
    // at startup; with wasm assets in dist/assets/ the default "../assets/..." resolves.
    define: {
      "process.env.NODE_ENV": production ? '"production"' : '"development"',
      "import.meta.url": "__molstudioImportMetaUrl",
    },
    banner: {
      js: 'const __molstudioImportMetaUrl = (typeof document !== "undefined" && document.currentScript && document.currentScript.src) || location.href;',
    },
  });

  if (watch) {
    await Promise.all([
      extensionContext.watch(),
      studioWorkerContext.watch(),
      webviewContext.watch(),
    ]);
    return;
  }

  await Promise.all([
    extensionContext.rebuild(),
    studioWorkerContext.rebuild(),
    webviewContext.rebuild(),
  ]);
  await Promise.all([
    extensionContext.dispose(),
    studioWorkerContext.dispose(),
    webviewContext.dispose(),
  ]);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
