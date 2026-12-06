import type { ComponentProps } from "react"
import { Pin } from "lucide-react"
import { CommandItem } from "@/components/ui/command"
import { cn } from "@/lib/utils"
import { TagIcon } from "../tags/TagIcon"

type DragItemProps = Pick<
  ComponentProps<typeof CommandItem>,
  "draggable" | "onDragStart" | "onDragOver" | "onDrop" | "onDragEnd"
>

/**
 * A tag in the tag filter's switcher menu, styled like the filter's chips
 * (icon, name, then its count), with its number shortcut when it has one,
 * active/excluded styling, vertical drag reordering for pinned tags, and a
 * pin/unpin button at the end.
 */
export function TagOverflowItem({
  tag,
  repo,
  count,
  pinned,
  canPin,
  shown,
  hidden,
  shortcut,
  dragging = false,
  dropEdge = null,
  dragProps,
  onPick,
  onPin,
}: {
  tag: string
  /** Whether it's a repo's slug. */
  repo: boolean
  /** How many chats have it; none shows for 0. */
  count: number
  pinned: boolean
  canPin: boolean
  shown: boolean
  hidden: boolean
  /** The number shortcut label (e.g. `⌘1`), when this tag has one. */
  shortcut: string | null
  dragging?: boolean
  dropEdge?: "before" | "after" | null
  dragProps?: DragItemProps | undefined
  onPick: () => void
  onPin: () => void
}) {
  return (
    <CommandItem
      value={tag}
      aria-current={shown ? "true" : undefined}
      onSelect={onPick}
      className={cn(
        "gap-1.5 py-1.5",
        dragging && "opacity-50",
        dropEdge &&
          "relative after:pointer-events-none after:absolute after:inset-x-1 after:h-0.5 after:bg-primary",
        dropEdge === "before" && "after:-top-px",
        dropEdge === "after" && "after:-bottom-px"
      )}
      {...dragProps}
    >
      <TagIcon
        repo={repo}
        className={cn(
          "size-3 opacity-60",
          shown && "opacity-100",
          shown && !repo && "text-primary"
        )}
      />
      <span
        className={cn(
          "truncate",
          shown && "font-medium text-primary",
          hidden && "text-destructive line-through"
        )}
      >
        {tag}
      </span>
      {count ? <span className="tabular-nums opacity-60">{count}</span> : null}
      {/* As a command shortcut, so the item leaves out its check mark. */}
      <span
        data-slot="command-shortcut"
        className="ml-auto flex items-center gap-1"
      >
        {shortcut ? (
          <span className="text-[10px] text-muted-foreground tabular-nums">
            {shortcut}
          </span>
        ) : null}
        <button
          type="button"
          aria-label={pinned ? `Unpin ${tag}` : `Pin ${tag}`}
          title={pinned ? "Unpin" : canPin ? "Pin" : "Pin (unpin one first)"}
          disabled={!pinned && !canPin}
          className={cn(
            "pointer-events-auto flex size-5 items-center justify-center rounded-sm hover:bg-background disabled:opacity-30",
            pinned
              ? "text-foreground opacity-100"
              : "opacity-50 hover:opacity-100"
          )}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            // Not a pick of the tag, which the item would take it as.
            event.stopPropagation()
            onPin()
          }}
        >
          <Pin className={cn("size-3", pinned && "fill-current")} />
        </button>
      </span>
    </CommandItem>
  )
}
