import type { DesktopBridge } from "../DesktopBridge"
import { createBrowserDevBridge } from "./createBrowserDevBridge"

let bridge: DesktopBridge | undefined

/**
 * The browser stand-in for the desktop bridge, when the Vite dev server was
 * started with the dev server's address and token (see zap.yaml). Undefined
 * in production builds and when those aren't set.
 */
export const getBrowserDevBridge = (): DesktopBridge | undefined => {
  if (!import.meta.env.DEV) return undefined

  const httpBaseUrl = import.meta.env.VITE_SIMPLKODE_SERVER_URL as
    | string
    | undefined

  // A .env from before the rename names it VITE_SIMPLCODE_DEV_AUTH_TOKEN.
  const devAuthToken = (import.meta.env.VITE_SIMPLKODE_DEV_AUTH_TOKEN ??
    import.meta.env.VITE_SIMPLCODE_DEV_AUTH_TOKEN) as string | undefined

  if (!httpBaseUrl || !devAuthToken) return undefined
  bridge ??= createBrowserDevBridge({ httpBaseUrl, devAuthToken })
  return bridge
}
