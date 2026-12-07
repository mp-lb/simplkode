import { defineConfig } from "tsup";

// One self-contained file, so the linked `simplkode` runs without the
// workspace's TypeScript sources or node_modules.
export default defineConfig({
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
});
