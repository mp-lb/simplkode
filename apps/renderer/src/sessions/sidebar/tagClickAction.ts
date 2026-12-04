import { isMac } from "../../shortcuts/isMac"

/** The keys held during a click or Enter. */
export type TagClickModifiers = {
  readonly metaKey: boolean
  readonly ctrlKey: boolean
  readonly shiftKey: boolean
}

/**
 * What clicking a tag in the filter does (clickTag), by the keys held:
 * mod adds it to the selection (⌘, as in Finder, since Ctrl-click opens the
 * context menu on macOS; Ctrl elsewhere), shift hides it, and a plain click
 * shows just it.
 */
export function tagClickAction(
  modifiers: TagClickModifiers
): "only" | "add" | "hide" {
  if (isMac() ? modifiers.metaKey : modifiers.ctrlKey) return "add"

  return modifiers.shiftKey ? "hide" : "only"
}
