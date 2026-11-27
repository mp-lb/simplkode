import type { UpdaterApi } from "@mp-lb/electron-kit/react"
import type { BuildInfo } from "@mp-lb/simplcode-core"
import type { SessionsBridge } from "./sessions/SessionsBridge"

/** The narrow bridge exposed by apps/desktop/src/preload.ts. */
export type DesktopBridge = {
  build: BuildInfo
  sessions: SessionsBridge
  updater: UpdaterApi
}

declare global {
  interface Window {
    simplcode?: DesktopBridge
  }
}
