import type { ShortcutScheme } from "./shortcutSchemes"
import { type ShortcutBinding, type ShortcutId, shortcuts } from "./shortcuts"

/** A shortcut's keys in `scheme`, or null when it has none there (or there's no shortcut). */
export function shortcutBinding(
  id: ShortcutId | undefined,
  scheme: ShortcutScheme
): ShortcutBinding | null {
  if (!id) return null

  const bindings: Partial<Record<ShortcutScheme, ShortcutBinding>> =
    shortcuts[id].bindings

  return bindings[scheme] ?? null
}
