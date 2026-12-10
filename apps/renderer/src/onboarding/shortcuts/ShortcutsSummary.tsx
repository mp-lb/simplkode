import { useAtomValue } from "jotai"
import { shortcutSchemeAtom } from "../../shortcuts/shortcutSchemeAtom"
import { shortcutSchemes } from "../../shortcuts/shortcutSchemes"

/** The shortcut scheme that's on. */
export function ShortcutsSummary() {
  return shortcutSchemes[useAtomValue(shortcutSchemeAtom)].label
}
