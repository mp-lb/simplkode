import { formatKeys } from "./formatKeys"
import type { ShortcutId } from "./shortcuts"
import { useShortcutBinding } from "./useShortcutBinding"

/** A shortcut's first key combination for a hint, such as "⌘ N", or "" when it has none. */
export function useShortcutLabel(id: ShortcutId | undefined): string {
  const binding = useShortcutBinding(id)
  if (!binding) return ""
  return formatKeys(binding.keys)[0]?.join(" ") ?? ""
}
