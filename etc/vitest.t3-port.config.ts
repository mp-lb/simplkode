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
    // T3 Code's test settings: long timeouts for tests that spawn processes,
    // no retries, the same faked timers, and setup that isolates tests from
    // the person's git config, provider credentials and temp directory.
    hookTimeout: 60_000,
    testTimeout: 60_000,
    retry: 0,
    fakeTimers: {
      toFake: [
        "setTimeout",
        "clearTimeout",
        "setInterval",
        "clearInterval",
        "setImmediate",
        "clearImmediate",
        "Date",
        "performance",
        "requestAnimationFrame",
        "cancelAnimationFrame",
        "requestIdleCallback",
        "cancelIdleCallback",
      ],
    },
    setupFiles: ["longTempDir", "providerEnv", "gitEnv"].map((name) =>
      fileURLToPath(new URL(`../packages/shared/src/testing/${name}.ts`, import.meta.url)),
    ),
  },
  root: process.cwd(),
  cacheDir: fileURLToPath(new URL("../node_modules/.vitest-t3-port", import.meta.url)),
});
