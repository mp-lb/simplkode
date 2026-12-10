import { type ShortcutScheme, shortcutSchemes } from "./shortcutSchemes"

/** The schemes in the order they're offered, Pro first. */
export const shortcutSchemeOptions = (
  Object.keys(shortcutSchemes) as ShortcutScheme[]
).map((value) => ({ value, label: shortcutSchemes[value].label }))
