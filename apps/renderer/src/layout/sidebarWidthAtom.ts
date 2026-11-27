import { atomWithStorage } from "jotai/utils"
import { sidebarWidth } from "./sidebarWidth"

/**
 * The sidebar width the person last dragged to. A UI preference, so it lives
 * in the renderer's localStorage, which Electron keeps in the app's data folder.
 */
export const sidebarWidthAtom = atomWithStorage(
  "simplcode:sidebar-width",
  sidebarWidth.default,
  undefined,
  { getOnInit: true }
)
