import { atom } from "jotai"
import { atomWithStorage } from "jotai/utils"
import { isShortcutScheme } from "./isShortcutScheme"
import type { ShortcutScheme } from "./shortcutSchemes"

const storedSchemeAtom = atomWithStorage<unknown>(
  "simplkode:shortcut-scheme",
  "pro",
  undefined,
  { getOnInit: true }
)

/** Which set of keyboard shortcuts is on: Pro unless a known one is saved. */
export const shortcutSchemeAtom = atom(
  (get): ShortcutScheme => {
    const stored = get(storedSchemeAtom)
    return isShortcutScheme(stored) ? stored : "pro"
  },
  (_get, set, scheme: ShortcutScheme) => set(storedSchemeAtom, scheme)
)
