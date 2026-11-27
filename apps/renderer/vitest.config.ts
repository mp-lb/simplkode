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
    },
    resolve: {
      alias: {
        "@": resolve(import.meta.dirname, "./src"),
        "~": resolve(import.meta.dirname, "./src/t3"),
      },
    },
  })
)
