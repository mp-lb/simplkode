import { atomWithStorage } from "jotai/utils"
import type { ShortcutScheme } from "./shortcutSchemes"

/** Which set of keyboard shortcuts is on. */
export const shortcutSchemeAtom = atomWithStorage<ShortcutScheme>(
  "simplkode:shortcut-scheme",
  "pro",
  undefined,
  { getOnInit: true }
)
