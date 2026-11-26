import type { UpdaterApi } from "@mp-lb/electron-kit/react"

/** The narrow bridge exposed by apps/desktop/src/preload.ts. */
export type DesktopBridge = {
  greet: (name: string) => Promise<{ message: string }>
  updater: UpdaterApi
}

declare global {
  interface Window {
    simplcode?: DesktopBridge
  }
}
