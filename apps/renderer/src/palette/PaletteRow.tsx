import {
  ArrowRight,
  CirclePlay,
  Folder,
  type LucideIcon,
  MessageSquare,
  MessageSquareDashed,
} from "lucide-react"
import { CommandItem } from "@/components/ui/command"
import { cn } from "@/lib/utils"
import { ShortcutKeys } from "../shortcuts/ShortcutKeys"
import type { PaletteItem } from "./PaletteItem"

// One icon per kind, not per item, so a search result says what it is.
const icons: Record<PaletteItem["source"], LucideIcon> = {
  command: CirclePlay,
  chat: MessageSquare,
  draft: MessageSquareDashed,
  repo: Folder,
}

/** One palette row: its kind's icon, title, then its subtitle and keys, or an arrow for what it opens (a draft's title in italics). */
export function PaletteRow({
  item,
  onSelect,
}: {
  item: PaletteItem
  onSelect: (item: PaletteItem) => void
}) {
  const Icon = icons[item.source]

  return (
    <CommandItem value={item.id} onSelect={() => onSelect(item)}>
      <Icon className="text-muted-foreground" />
      <span
        className={cn(
          "min-w-0 flex-1 truncate",
          item.source === "draft" && "italic"
        )}
      >
        {item.title}
      </span>
      {item.subtitle ? (
        <span className="truncate text-muted-foreground">{item.subtitle}</span>
      ) : null}
      {item.binding ? (
        <span data-slot="command-shortcut">
          <ShortcutKeys binding={item.binding} />
        </span>
      ) : null}
      {item.source !== "command" ? (
        <ArrowRight className="text-muted-foreground" />
      ) : null}
    </CommandItem>
  )
}
