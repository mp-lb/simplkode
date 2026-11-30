import { atomWithStorage } from "jotai/utils"
import type { ThemeFont } from "./themeFonts"

/** The interface font. */
export const themeFontAtom = atomWithStorage<ThemeFont>(
  "simplcode:theme-font",
  "ibm-plex-sans",
  undefined,
  { getOnInit: true }
)
