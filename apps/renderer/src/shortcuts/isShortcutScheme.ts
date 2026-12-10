import { type ShortcutScheme, shortcutSchemes } from "./shortcutSchemes"

/** Whether `value` names one of the shortcut schemes. */
export function isShortcutScheme(value: unknown): value is ShortcutScheme {
  return typeof value === "string" && Object.hasOwn(shortcutSchemes, value)
}
