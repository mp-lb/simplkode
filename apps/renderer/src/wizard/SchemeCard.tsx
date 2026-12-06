import { cn } from "@/lib/utils"
import { formatKeys } from "../shortcuts/formatKeys"
import { shortcutBinding } from "../shortcuts/shortcutBinding"
import type { ShortcutScheme } from "../shortcuts/shortcutSchemes"
import { type ShortcutId, shortcuts } from "../shortcuts/shortcuts"

/** A few of a scheme's shortcuts, to show what it's like. */
const sample: ReadonlyArray<ShortcutId> = [
  "newChat",
  "commandPalette",
  "nextChat",
  "archiveChat",
  "tagChat",
]

/** One shortcut scheme to pick: what it's like, and a taste of its keys. */
export function SchemeCard({
  scheme,
  label,
  description,
  selected,
  onSelect,
}: {
  scheme: ShortcutScheme
  label: string
  description: string
  selected: boolean
  onSelect: () => void
}) {
  const count = (Object.keys(shortcuts) as ShortcutId[]).filter(
    (id) => shortcutBinding(id, scheme) !== null
  ).length

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "flex flex-col gap-3 border p-4 text-left outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring",
        selected && "border-primary ring-1 ring-primary"
      )}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-muted-foreground">{count} shortcuts</span>
      </div>
      <p className="text-muted-foreground">{description}</p>
      <ul className="flex flex-col gap-1">
        {sample.map((id) => {
          const binding = shortcutBinding(id, scheme)
          return (
            <li
              key={id}
              className={cn(
                "flex items-center justify-between gap-4",
                !binding && "text-muted-foreground line-through"
              )}
            >
              <span>{shortcuts[id].description}</span>
              {binding ? (
                <kbd className="border px-1 font-sans">
                  {formatKeys(binding.shownKeys ?? binding.keys)[0]?.join(" ")}
                </kbd>
              ) : null}
            </li>
          )
        })}
      </ul>
    </button>
  )
}
