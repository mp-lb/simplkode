import { atomWithStorage } from "jotai/utils"
import type { ThemeFont } from "@mp-lb/theme"

/** The interface font. */
export const themeFontAtom = atomWithStorage<ThemeFont>(
  "simplkode:theme-font",
  "ibm-plex-sans",
  undefined,
  { getOnInit: true }
)
