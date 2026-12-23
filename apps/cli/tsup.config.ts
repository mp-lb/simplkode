import { defineConfig } from "tsup";
import { serverDefines } from "../../etc/serverDefines.ts";

export default defineConfig([
  // One self-contained file, so the linked `simplkode` runs without the
  // workspace's TypeScript sources or node_modules.
  {
    entry: { simplkode: "src/main.ts" },
    format: ["esm"],
    outExtension: () => ({ js: ".mjs" }),
    platform: "node",
    target: "node22",
    noExternal: [/.*/],
    removeNodeProtocol: false,
    clean: true,
    banner: {
      js: "#!/usr/bin/env node\nimport { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
    },
  },
  // The server `simplkode up` runs, bundled beside it as the desktop app
  // bundles it (apps/desktop/tsup.config.ts), and the helper it starts.
  {
    define: serverDefines,
    entry: {
      server: "../server/src/simplkode/main.ts",
      "process-launcher": "../server/src/process-launcher.ts",
    },
    format: ["esm"],
    outExtension: () => ({ js: ".mjs" }),
    platform: "node",
    target: "node22",
    noExternal: [/.*/],
    removeNodeProtocol: false,
    banner: {
      js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
    },
  },
]);
