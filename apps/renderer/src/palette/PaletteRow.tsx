import { ArrowRight } from "lucide-react"
import { CommandItem } from "@/components/ui/command"
import { cn } from "@/lib/utils"
import { ShortcutKeys } from "../shortcuts/ShortcutKeys"
import type { PaletteItem } from "./PaletteItem"

/** One palette row: its icon, title, then its subtitle and keys, or an arrow for a chat or draft (a draft's title in italics). */
export function PaletteRow({
  item,
  onSelect,
}: {
  item: PaletteItem
  onSelect: (item: PaletteItem) => void
}) {
  return (
    <CommandItem value={item.id} onSelect={() => onSelect(item)}>
      <item.Icon className="text-muted-foreground" />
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
