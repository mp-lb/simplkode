import { resolve } from "node:path"
import react from "@vitejs/plugin-react"
import { defineConfig, mergeConfig } from "vitest/config"
import reactPreset from "@mp-lb/fssstack-testing/vitest/react"

export default mergeConfig(
  reactPreset,
  defineConfig({
    plugins: [react()],
    test: {
      setupFiles: ["./src/test-setup.ts"],
      // Node 25+ has its own (empty) localStorage, which hides jsdom's.
      execArgv: process.allowedNodeEnvironmentFlags.has(
        "--no-experimental-webstorage"
      )
        ? ["--no-experimental-webstorage"]
        : [],
    },
    resolve: {
      alias: {
        "@": resolve(import.meta.dirname, "./src"),
        // Files ported from T3 Code's web app keep its paths (see the feed).
        "~": resolve(import.meta.dirname, "./src/sessions/feed/t3like"),
        "gt-react": resolve(
          import.meta.dirname,
          "./src/sessions/feed/t3like/i18n/gtReact.tsx"
        ),
        "gt-i18n": resolve(
          import.meta.dirname,
          "./src/sessions/feed/t3like/i18n/gtI18n.ts"
        ),
      },
    },
  })
)
