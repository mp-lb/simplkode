import type { DesktopBridge } from "./DesktopBridge"

export const getDesktop = (): DesktopBridge | undefined => window.simplcode
