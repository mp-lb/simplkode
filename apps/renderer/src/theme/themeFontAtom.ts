import { atomWithStorage } from "jotai/utils"
import type { ThemeFont } from "./themeFonts"

/** The interface font. */
export const themeFontAtom = atomWithStorage<ThemeFont>(
  "simplkode:theme-font",
  "ibm-plex-sans",
  undefined,
  { getOnInit: true }
)
