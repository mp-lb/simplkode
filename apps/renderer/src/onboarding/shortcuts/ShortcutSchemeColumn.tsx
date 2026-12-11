import { Check } from "lucide-react"
import { cn } from "@/lib/utils"
import { ShortcutList } from "../../shortcuts/ShortcutList"
import {
  type ShortcutScheme,
  shortcutSchemes,
} from "../../shortcuts/shortcutSchemes"

/** One scheme to pick, as a column: its name, what it's for and all its keys. */
export function ShortcutSchemeColumn({
  scheme,
  selected,
  onSelect,
}: {
  scheme: ShortcutScheme
  selected: boolean
  onSelect: () => void
}) {
  const { label, description } = shortcutSchemes[scheme]

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "flex flex-col gap-3 p-3 text-left text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected ? "bg-muted" : "bg-muted/40 hover:bg-muted/70"
      )}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        <span
          aria-hidden
          className={cn(
            "grid size-4 place-items-center rounded-full border",
            selected && "border-primary bg-primary text-primary-foreground"
          )}
        >
          {selected ? <Check className="size-3" /> : null}
        </span>
      </span>
      <span className="text-muted-foreground">{description}</span>
      <ShortcutList
        scheme={scheme}
        className="border-t border-foreground/10 pt-3"
      />
    </button>
  )
}
