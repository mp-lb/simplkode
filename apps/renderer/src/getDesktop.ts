import { getBrowserDevBridge } from "./browserDev/getBrowserDevBridge"
import type { DesktopBridge } from "./DesktopBridge"

/** The desktop preload's bridge, or the browser stand-in in development. */
export const getDesktop = (): DesktopBridge | undefined =>
  window.simplcode ?? getBrowserDevBridge()
