import { getDesktop } from "../getDesktop"
import type { SessionsBridge } from "./SessionsBridge"

export const getSessionsBridge = (): SessionsBridge => {
  const sessions = getDesktop()?.sessions
  if (!sessions) throw new Error("Open Simplcode in the desktop app.")
  return sessions
}
