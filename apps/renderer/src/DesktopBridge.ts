import type { UpdaterApi } from "@mp-lb/electron-kit/react"
import type { BuildInfo } from "@mp-lb/simplcode-core"

/** The narrow bridge exposed by apps/desktop/src/preload.ts. */
export type DesktopBridge = {
  build: BuildInfo
  greet: (name: string) => Promise<{ message: string }>
  updater: UpdaterApi
}

declare global {
  interface Window {
    simplcode?: DesktopBridge
  }
}
