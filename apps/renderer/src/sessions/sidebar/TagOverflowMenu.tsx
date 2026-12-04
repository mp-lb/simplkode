import { useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { canPinAnother, togglePinnedTag } from "../tags/pinnedTagList"
import { useSavePinnedTags } from "../tags/useSavePinnedTags"
import type { TagClickModifiers } from "./tagClickAction"
import { TagOverflowItem } from "./TagOverflowItem"

const noModifiers: TagClickModifiers = {
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
}

/**
 * The tag filter's +N button, for the tags that don't fit: it opens a
 * search of them. Picking one works like clicking a chip, with the same
 * keys (`onPick` gets those held), and each has a pin button.
 */
export function TagOverflowMenu({
  tags,
  counts,
  pinned,
  repos,
  onPick,
}: {
  tags: ReadonlyArray<string>
  counts: ReadonlyMap<string, number>
  pinned: ReadonlyArray<string>
  repos: ReadonlySet<string>
  onPick: (tag: string, modifiers: TagClickModifiers) => void
}) {
  const [open, setOpen] = useState(false)
  const savePinnedTags = useSavePinnedTags()
  // The list's select event doesn't carry the keys, so they're kept here.
  const modifiers = useRef<TagClickModifiers>(noModifiers)

  const remember = (event: TagClickModifiers) => {
    modifiers.current = {
      metaKey: event.metaKey,
      ctrlKey: event.ctrlKey,
      shiftKey: event.shiftKey,
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            size="xs"
            variant="ghost"
            aria-label={`${tags.length} more ${tags.length === 1 ? "tag" : "tags"}`}
            className="text-muted-foreground"
          />
        }
      >
        +{tags.length}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 p-0">
        <Command onPointerDown={remember} onKeyDown={remember}>
          <CommandInput placeholder="Find a tag" />
          <CommandList>
            <CommandEmpty>No tags found.</CommandEmpty>
            {tags.map((tag) => (
              <TagOverflowItem
                key={tag}
                tag={tag}
                repo={repos.has(tag)}
                count={counts.get(tag) ?? 0}
                canPin={canPinAnother(pinned)}
                onPick={() => {
                  setOpen(false)
                  onPick(tag, modifiers.current)
                }}
                onPin={() => savePinnedTags(togglePinnedTag(pinned, tag))}
              />
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
