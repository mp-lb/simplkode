import type { UpdaterApi } from "@mp-lb/electron-kit/react"
import type { BuildInfo, RemoteBridge } from "@mp-lb/simplcode-core"

/** The narrow bridge exposed by apps/desktop/src/preload.ts. */
export type DesktopBridge = {
  build: BuildInfo
  updater: UpdaterApi
  /** The local server that runs sessions. */
  server: {
    httpBaseUrl: string
    bearerToken: () => Promise<string>
  }
  /** Remote control; absent outside the desktop app. */
  remote?: RemoteBridge
  /** The system's file manager. */
  folders: {
    /** Opens a folder; false when it isn't one or couldn't be opened. */
    open: (path: string) => Promise<boolean>
  }
  /** The system's window buttons, drawn over the toolbar. */
  titleBar: {
    setColors: (colors: { color: string; symbolColor: string }) => void
  }
}

declare global {
  interface Window {
    simplcode?: DesktopBridge
  }
}
