import type { UpdaterApi } from "@mp-lb/electron-kit/react"
import type {
  AccountBridge,
  BuildInfo,
  RemoteBridge,
} from "@mp-lb/simplkode-core"

/** The narrow bridge exposed by apps/desktop/src/preload.ts. */
export type DesktopBridge = {
  build: BuildInfo
  updater: UpdaterApi
  /** The local server that runs sessions. */
  server: {
    httpBaseUrl: string
    bearerToken: () => Promise<string>
  }
  /** The MAP Lab account; absent outside the desktop app. */
  account?: AccountBridge
  /** Remote control; absent outside the desktop app. */
  remote?: RemoteBridge
  /** The system's file manager. */
  folders: {
    /** Opens a folder; false when it isn't one or couldn't be opened. */
    open: (path: string) => Promise<boolean>
    /**
     * Asks the user to pick a folder, starting at `startAt` (`~` is the
     * home folder); the folder picked, written with `~`, or null if none.
     */
    pick: (startAt: string) => Promise<string | null>
  }
  /** The system's window buttons, drawn over the toolbar. */
  titleBar: {
    setColors: (colors: { color: string; symbolColor: string }) => void
  }
}

declare global {
  interface Window {
    simplkode?: DesktopBridge
  }
}
