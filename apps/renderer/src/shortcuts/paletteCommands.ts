import { shortcutBinding } from "./shortcutBinding"
import type { ShortcutScheme } from "./shortcutSchemes"
import {
  type ShortcutArea,
  type ShortcutBinding,
  type ShortcutId,
  shortcuts,
} from "./shortcuts"

type PaletteCommand = {
  readonly id: ShortcutId
  readonly description: string
  readonly area: ShortcutArea
  /** Its keys in the scheme, or null when it has none there. */
  readonly binding: ShortcutBinding | null
  readonly run: () => void
}

/**
 * The command palette's commands: those something on screen handles, in
 * the order shortcuts are listed, leaving out the ones that need their keys.
 */
export function paletteCommands(
  handlers: ReadonlyMap<ShortcutId, () => void>,
  scheme: ShortcutScheme
): ReadonlyArray<PaletteCommand> {
  return (Object.keys(shortcuts) as ShortcutId[]).flatMap((id) => {
    const shortcut: { inPalette?: false } & (typeof shortcuts)[ShortcutId] =
      shortcuts[id]

    const run = handlers.get(id)
    if (!run || shortcut.inPalette === false) return []

    return [
      {
        id,
        description: shortcut.description,
        area: shortcut.area,
        binding: shortcutBinding(id, scheme),
        run,
      },
    ]
  })
}
