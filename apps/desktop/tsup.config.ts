import { defineConfig } from "tsup";

// Only dist/ is packaged, so bundle every dependency except Electron itself.
export default defineConfig({
  entry: ["src/main.ts", "src/preload.ts"],
  format: ["cjs"],
  platform: "node",
  target: "node20",
  clean: true,
  // Bundled ESM dependencies (the Claude Agent SDK) read import.meta.url.
  shims: true,
  external: ["electron"],
  noExternal: [/^(?!electron$).*/],
});
