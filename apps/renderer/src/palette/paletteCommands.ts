import { Zap } from "lucide-react"
import { shortcutAreas } from "../shortcuts/shortcutAreas"
import { shortcutBinding } from "../shortcuts/shortcutBinding"
import type { ShortcutScheme } from "../shortcuts/shortcutSchemes"
import { type ShortcutId, shortcuts } from "../shortcuts/shortcuts"
import type { PaletteItem } from "./PaletteItem"

const areaTitles = new Map(
  shortcutAreas.map(({ area, title }) => [area, title])
)

/**
 * The command palette's commands: those something on screen handles, in
 * the order shortcuts are listed, leaving out the ones that need their keys.
 */
export function paletteCommands(
  handlers: ReadonlyMap<ShortcutId, () => void>,
  scheme: ShortcutScheme
): ReadonlyArray<PaletteItem> {
  return (Object.keys(shortcuts) as ShortcutId[]).flatMap((id) => {
    const shortcut: { inPalette?: false } & (typeof shortcuts)[ShortcutId] =
      shortcuts[id]

    const run = handlers.get(id)
    if (!run || shortcut.inPalette === false) return []

    return [
      {
        id,
        title: shortcut.description,
        keywords: [],
        Icon: Zap,
        source: "command",
        group: areaTitles.get(shortcut.area) ?? shortcut.area,
        subtitle: null,
        binding: shortcutBinding(id, scheme),
        run,
      },
    ]
  })
}
