import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Tests ported from T3 Code import vitest through vite-plus (`vite-plus/test`)
// and need vitest 5 for @effect/vitest. Alias it so the files stay unchanged.
export default defineConfig({
  resolve: {
    alias: {
      "vite-plus/test": "vitest",
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
  root: process.cwd(),
  cacheDir: fileURLToPath(new URL("../node_modules/.vitest-t3-port", import.meta.url)),
});
