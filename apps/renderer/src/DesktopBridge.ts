import type { UpdaterApi } from "@mp-lb/electron-kit/react"
import type { BuildInfo } from "@mp-lb/simplcode-core"

/** The narrow bridge exposed by apps/desktop/src/preload.ts. */
export type BackendConnection = {
  httpBaseUrl: string
  wsBaseUrl: string
  bearerToken: string
}

export type DesktopBridge = {
  build: BuildInfo
  /** The local T3 Code server the desktop app starts. */
  backend: { getConnection: () => Promise<BackendConnection> }
  updater: UpdaterApi
}

declare global {
  interface Window {
    simplcode?: DesktopBridge
  }
}
