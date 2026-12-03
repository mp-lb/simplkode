import { resolve } from "node:path"
import { mergeConfig, type Plugin } from "vite"
import desktopConfig from "./vite.config"

const page = "phone.html"

// The phone page is the site's front page: served at / in development and
// written as index.html.
const phonePageAtRoot: Plugin = {
  name: "phone-page-at-root",
  // After Vite has written the page into the bundle.
  enforce: "post",
  configureServer: (server) => {
    server.middlewares.use((request, _response, next) => {
      if (request.url === "/" || request.url?.startsWith("/?"))
        request.url = `/${page}${request.url.slice(1)}`
      next()
    })
  },
  generateBundle: (_options, bundle) => {
    const html = bundle[page]
    if (html) html.fileName = "index.html"
  },
}

// The phone page (remote control): the same renderer, from phone.html.
// Served on the network in development so a phone can open it.
export default mergeConfig(desktopConfig, {
  plugins: [phonePageAtRoot],
  build: {
    outDir: resolve(import.meta.dirname, "dist-phone"),
    rollupOptions: { input: resolve(import.meta.dirname, page) },
  },
  server: { host: "0.0.0.0", strictPort: true },
})
