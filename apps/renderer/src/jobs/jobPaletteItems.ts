import { Trash2 } from "lucide-react"
import type { PaletteItem } from "../palette/PaletteItem"

/** The palette's job commands: deleting every archived chat, after a confirm. */
export function jobPaletteItems(
  confirmDeleteArchived: () => void
): ReadonlyArray<PaletteItem> {
  return [
    {
      id: "delete-archived-chats",
      title: "Delete archived chats",
      keywords: ["clean up", "remove", "archive"],
      Icon: Trash2,
      source: "command",
      group: "Chats",
      subtitle: null,
      binding: null,
      run: confirmDeleteArchived,
    },
  ]
}
