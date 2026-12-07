import { atomWithStorage } from "jotai/utils"
import type { ThemeMode } from "./themeModes"

/** Light, dark or auto (follow the system). */
export const themeModeAtom = atomWithStorage<ThemeMode>(
  "simplkode:theme-mode",
  "auto",
  undefined,
  { getOnInit: true }
)
