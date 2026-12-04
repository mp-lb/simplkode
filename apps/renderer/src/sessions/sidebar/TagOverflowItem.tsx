import { Pin } from "lucide-react"
import { CommandItem } from "@/components/ui/command"
import { TagIcon } from "../tags/TagIcon"

/**
 * A tag in the tag filter's overflow menu, styled like the filter's chips
 * (icon, name, then its count), with a pin button at the end that pins it
 * to the front of the filter, disabled while no more fit.
 */
export function TagOverflowItem({
  tag,
  repo,
  count,
  canPin,
  onPick,
  onPin,
}: {
  tag: string
  /** Whether it's a repo's slug. */
  repo: boolean
  /** How many chats have it; none shows for 0. */
  count: number
  canPin: boolean
  onPick: () => void
  onPin: () => void
}) {
  return (
    <CommandItem value={tag} onSelect={onPick} className="gap-1 py-1.5">
      <TagIcon repo={repo} className="size-3 opacity-60" />
      <span className="truncate">{tag}</span>
      {count ? <span className="tabular-nums opacity-60">{count}</span> : null}
      {/* As a command shortcut, so the item leaves out its check mark. */}
      <span data-slot="command-shortcut" className="ml-auto flex">
        <button
          type="button"
          aria-label={`Pin ${tag}`}
          title={canPin ? "Pin" : "Pin (unpin one first)"}
          disabled={!canPin}
          className="pointer-events-auto flex size-5 items-center justify-center rounded-sm opacity-60 hover:bg-background hover:opacity-100 disabled:opacity-30"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            // Not a pick of the tag, which the item would take it as.
            event.stopPropagation()
            onPin()
          }}
        >
          <Pin className="size-3" />
        </button>
      </span>
    </CommandItem>
  )
}
