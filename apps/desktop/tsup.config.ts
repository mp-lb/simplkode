import { defineConfig } from "tsup";
import { serverDefines } from "../../etc/serverDefines.ts";

// Only dist/ is packaged, so bundle every dependency except Electron itself.
// The build script empties dist/ first: the two bundles build side by side.
export default defineConfig([
  {
    entry: ["src/main.ts", "src/preload.ts"],
    format: ["cjs"],
    platform: "node",
    target: "node20",
    // Bundled ESM dependencies (the Claude Agent SDK) read import.meta.url.
    shims: true,
    external: ["electron"],
    noExternal: [/^(?!electron$).*/],
  },
  // The local server, which the packaged app runs as dist/server.mjs, and
  // the helper it starts; a dev build runs both from source instead.
  {
    define: serverDefines,
    entry: {
      server: "../server/src/simplkode/main.ts",
      // The server starts this beside itself (ProcessLauncher.ts) on Linux.
      "process-launcher": "../server/src/process-launcher.ts",
    },
    format: ["esm"],
    outExtension: () => ({ js: ".mjs" }),
    platform: "node",
    target: "node22",
    external: ["electron"],
    noExternal: [/.*/],
    // Keep node: imports as written: some built-ins (node:sea) exist only so.
    removeNodeProtocol: false,
    // Bundled CommonJS dependencies call require.
    banner: {
      js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
    },
  },
]);
