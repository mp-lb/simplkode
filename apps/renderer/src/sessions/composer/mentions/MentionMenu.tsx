import { useLayoutEffect, useRef } from "react"
import { Command, CommandGroup, CommandList } from "@/components/ui/command"
import type { MentionItem } from "./MentionItem"
import { MentionMenuItem } from "./MentionMenuItem"
import type { MentionTriggerKind } from "./MentionTrigger"

const emptyMessage = (input: {
  readonly kind: MentionTriggerKind
  readonly loading: boolean
  readonly hasFolders: boolean
}): string => {
  if (input.kind === "file" && !input.hasFolders) {
    return "Pick a repo to mention files."
  }

  if (input.loading) {
    return input.kind === "file"
      ? "Searching files…"
      : "Loading skills and commands…"
  }

  if (input.kind === "skill") {
    return "No matching skills. Try / for commands."
  }

  if (input.kind === "file") {
    return "No matching files or folders."
  }

  return "No matching commands or skills."
}

const headingFor = (kind: MentionTriggerKind): string => {
  if (kind === "skill") return "Skills"
  if (kind === "file") return "Files"
  return "Commands & skills"
}

/**
 * Floating shadcn Command popup above the composer for `$` skills, `/` commands,
 * and `@` file mentions. Controlled by the composer so the textarea keeps focus.
 */
export function MentionMenu({
  listId,
  triggerKind,
  items,
  activeItemId,
  loading,
  hasFolders,
  onHighlight,
  onSelect,
}: {
  readonly listId: string
  readonly triggerKind: MentionTriggerKind
  readonly items: ReadonlyArray<MentionItem>
  readonly activeItemId: string | null
  readonly loading: boolean
  readonly hasFolders: boolean
  readonly onHighlight: (id: string) => void
  readonly onSelect: (item: MentionItem) => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!activeItemId || !containerRef.current) return
    const escaped = CSS.escape(activeItemId)

    const el = containerRef.current.querySelector<HTMLElement>(
      `[data-mention-item-id="${escaped}"]`
    )

    el?.scrollIntoView?.({ block: "nearest" })
  }, [activeItemId])

  return (
    <div
      ref={containerRef}
      className="absolute right-0 bottom-full left-0 z-30 mb-1.5 border bg-popover text-popover-foreground shadow-md"
    >
      <Command
        shouldFilter={false}
        value={activeItemId ?? ""}
        onValueChange={(value) => {
          if (value) onHighlight(value)
        }}
      >
        {items.length > 0 ? (
          <CommandList
            id={listId}
            aria-label={headingFor(triggerKind)}
            className="max-h-64"
          >
            <CommandGroup heading={headingFor(triggerKind)}>
              {items.map((item) => (
                <MentionMenuItem
                  key={item.id}
                  item={item}
                  optionId={`${listId}-${encodeURIComponent(item.id)}`}
                  active={item.id === activeItemId}
                  onHighlight={onHighlight}
                  onSelect={onSelect}
                />
              ))}
            </CommandGroup>
          </CommandList>
        ) : (
          <div className="px-3 py-2.5 text-xs text-muted-foreground">
            {emptyMessage({ kind: triggerKind, loading, hasFolders })}
          </div>
        )}
      </Command>
    </div>
  )
}
