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
