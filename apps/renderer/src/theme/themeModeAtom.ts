import { atomWithStorage } from "jotai/utils"
import type { ThemeMode } from "@mp-lb/theme"

/** Light, dark or auto (follow the system). */
export const themeModeAtom = atomWithStorage<ThemeMode>(
  "simplkode:theme-mode",
  "auto",
  undefined,
  { getOnInit: true }
)
