import { atomWithStorage } from "jotai/utils"
import type { ThemeTemperature } from "./themeTemperatures"

/** How the greys are tinted. */
export const themeTemperatureAtom = atomWithStorage<ThemeTemperature>(
  "simplcode:theme-temperature",
  "warm",
  undefined,
  { getOnInit: true }
)
