import type { UpdaterApi } from "@mp-lb/electron-kit/react"
import type { BuildInfo } from "@mp-lb/simplcode-core"

/** The narrow bridge exposed by apps/desktop/src/preload.ts. */
export type DesktopBridge = {
  build: BuildInfo
  updater: UpdaterApi
  /** The local server that runs sessions. */
  server: {
    httpBaseUrl: string
    bearerToken: () => Promise<string>
  }
}

declare global {
  interface Window {
    simplcode?: DesktopBridge
  }
}
