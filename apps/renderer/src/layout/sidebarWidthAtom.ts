import { atomWithStorage } from "jotai/utils"
import { parseSidebarWidth } from "./parseSidebarWidth"
import { sidebarWidth } from "./sidebarWidth"

/**
 * The sidebar width the person last dragged to. A UI preference, so it lives
 * in the renderer's localStorage, which Electron keeps in the app's data folder.
 */
export const sidebarWidthAtom = atomWithStorage<number>(
  "simplcode.sidebar.width",
  sidebarWidth.default,
  {
    getItem: (key) => {
      try {
        return parseSidebarWidth(localStorage.getItem(key))
      } catch {
        return sidebarWidth.default
      }
    },
    setItem: (key, value) => {
      try {
        localStorage.setItem(key, JSON.stringify(value))
      } catch {
        // Storage can be unavailable; the width still updates in memory.
      }
    },
    removeItem: (key) => {
      try {
        localStorage.removeItem(key)
      } catch {
        // Ignore unavailable storage.
      }
    },
  },
  { getOnInit: true }
)
