import { atomWithStorage } from "jotai/utils"
import type { ThemeTemperature } from "@mp-lb/theme"

/** How the greys are tinted. */
export const themeTemperatureAtom = atomWithStorage<ThemeTemperature>(
  "simplkode:theme-temperature",
  "warm",
  undefined,
  { getOnInit: true }
)
