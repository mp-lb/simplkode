import type { ShortcutArea } from "./shortcuts"

/** How shortcuts are grouped for display, in order. */
export const shortcutAreas: ReadonlyArray<{
  area: ShortcutArea
  title: string
}> = [
  { area: "chats", title: "Chats" },
  { area: "app", title: "App" },
]
