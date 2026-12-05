import { type RefObject, useRef, useState } from "react"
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
import { focusChat } from "../../shortcuts/focusChat"
import { isMac } from "../../shortcuts/isMac"
import { useShortcut } from "../../shortcuts/useShortcut"
import { useShortcutBinding } from "../../shortcuts/useShortcutBinding"
import { canPinAnother, togglePinnedTag } from "../tags/pinnedTagList"
import { useSavePinnedTags } from "../tags/useSavePinnedTags"
import type { TagClickModifiers } from "./tagClickAction"
import { NUMBERED_TAGS } from "./tagFilter"
import { TagOverflowItem } from "./TagOverflowItem"
import { usePinnedTagDrag } from "./usePinnedTagDrag"

const noModifiers: TagClickModifiers = {
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
}

const notInDialog = {
  ignoreEventWhen: () =>
    document.querySelector('[data-slot="dialog-content"]') !== null,
}

/**
 * The tag filter's searchable switcher, opened from the `+N` overflow button
 * (when tags don't all fit on one line) or with the `filterByTag` shortcut.
 * Lists every tag in rank order—pinned tags first, draggable to reorder, with
 * their number shortcuts—and picking one works like clicking a chip.
 */
export function TagOverflowMenu({
  tags,
  overflowCount,
  anchorRef,
  counts,
  pinned,
  repos,
  included,
  excluded,
  onPick,
}: {
  /** Every tag in rank order (pinned first, then repos, then most used). */
  tags: ReadonlyArray<string>
  /** How many tags didn't fit inline; 0 omits the `+N` button. */
  overflowCount: number
  /** Where the popover anchors when no `+N` button is rendered. */
  anchorRef: RefObject<HTMLElement | null>
  counts: ReadonlyMap<string, number>
  pinned: ReadonlyArray<string>
  repos: ReadonlySet<string>
  included: ReadonlyArray<string>
  excluded: ReadonlyArray<string>
  onPick: (tag: string, modifiers: TagClickModifiers) => void
}) {
  const [open, setOpen] = useState(false)
  const savePinnedTags = useSavePinnedTags()
  const drag = usePinnedTagDrag(pinned, "y")
  const mod = isMac() ? "⌘" : "Ctrl+"
  const numberKeys = useShortcutBinding("filterByTagNumber") !== null
  // The list's select event doesn't carry the keys, so they're kept here.
  const modifiers = useRef<TagClickModifiers>(noModifiers)

  useShortcut("filterByTag", () => setOpen((was) => !was), notInDialog)

  const remember = (event: TagClickModifiers) => {
    modifiers.current = {
      metaKey: event.metaKey,
      ctrlKey: event.ctrlKey,
      shiftKey: event.shiftKey,
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {overflowCount > 0 ? (
        <PopoverTrigger
          render={
            <Button
              size="xs"
              variant="ghost"
              aria-label={`${overflowCount} more ${overflowCount === 1 ? "tag" : "tags"}`}
              className="shrink-0 text-muted-foreground"
            />
          }
        >
          +{overflowCount}
        </PopoverTrigger>
      ) : null}
      <PopoverContent
        align="start"
        anchor={overflowCount === 0 ? anchorRef : undefined}
        className="w-60 p-0"
        finalFocus={() => {
          focusChat()
          return false
        }}
      >
        <Command onPointerDown={remember} onKeyDown={remember}>
          <CommandInput placeholder="Filter by tag" />
          <CommandList>
            <CommandEmpty>No tags found.</CommandEmpty>
            {tags.map((tag, index) => {
              const isPinned = pinned.includes(tag)
              const dropEdge = drag.drop?.tag === tag ? drag.drop.edge : null

              return (
                <TagOverflowItem
                  key={tag}
                  tag={tag}
                  repo={repos.has(tag)}
                  count={counts.get(tag) ?? 0}
                  pinned={isPinned}
                  canPin={canPinAnother(pinned)}
                  shown={included.includes(tag)}
                  hidden={excluded.includes(tag)}
                  shortcut={
                    numberKeys && index < NUMBERED_TAGS
                      ? `${mod}${index + 1}`
                      : null
                  }
                  dragging={drag.dragging === tag}
                  dropEdge={dropEdge}
                  dragProps={isPinned ? drag.chipProps(tag) : undefined}
                  onPick={() => {
                    setOpen(false)
                    onPick(tag, modifiers.current)
                  }}
                  onPin={() => savePinnedTags(togglePinnedTag(pinned, tag))}
                />
              )
            })}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
