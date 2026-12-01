import { useAtomValue } from "jotai"
import { shortcutBinding } from "./shortcutBinding"
import type { ShortcutBinding, ShortcutId } from "./shortcuts"
import { shortcutSchemeAtom } from "./shortcutSchemeAtom"

/** A shortcut's keys in the scheme that's on, or null when it has none there. */
export function useShortcutBinding(
  id: ShortcutId | undefined
): ShortcutBinding | null {
  return shortcutBinding(id, useAtomValue(shortcutSchemeAtom))
}
