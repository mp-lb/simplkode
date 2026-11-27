import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// The desktop app loads the build from disk, so asset URLs must be relative.
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
      // Code ported from T3 Code's apps/web imports through `~`.
      "~": resolve(import.meta.dirname, "./src/t3"),
    },
  },
})
