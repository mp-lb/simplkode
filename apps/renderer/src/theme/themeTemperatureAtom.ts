import { atomWithStorage } from "jotai/utils"
import type { ThemeTemperature } from "./themeTemperatures"

/** How the greys are tinted. */
export const themeTemperatureAtom = atomWithStorage<ThemeTemperature>(
  "simplkode:theme-temperature",
  "warm",
  undefined,
  { getOnInit: true }
)
