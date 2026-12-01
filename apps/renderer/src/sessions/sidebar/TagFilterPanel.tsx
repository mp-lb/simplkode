import { useAtom } from "jotai"
import { type MouseEvent, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { isMac } from "../../shortcuts/isMac"
import { TagContextMenu } from "../tags/TagContextMenu"
import { clickTag, noTagFilter, NUMBERED_TAGS } from "./tagFilter"
import { tagFilterAtom } from "./tagFilterAtom"

/**
 * The tag filter, at the top of the sidebar while open. Tags work like tabs:
 * a click shows just that tag, ⌘/Ctrl-click adds one, and shift-click hides
 * chats with one (struck through). Tags come most used first; the first
 * five show, on mod+1 to mod+5, and so does any picked tag. The rest are
 * behind a +N button that searches them: picking one adds it to the
 * selection, so it shows until it leaves the selection. With two or more
 * shown, All or Any says whether chats need all of them or one.
 */
export function TagFilterPanel({
  tags,
  counts,
}: {
  /** Most used first (rankTags). */
  tags: ReadonlyArray<string>
  /** How many chats have each tag, shown after it. */
  counts: ReadonlyMap<string, number>
}) {
  const [state, setState] = useAtom(tagFilterAtom)
  const included = state.included.filter((tag) => tags.includes(tag))

  const picked = (tag: string) =>
    state.included.includes(tag) || state.excluded.includes(tag)

  const activeCount = tags.filter(picked).length

  const shownTags = tags.filter(
    (tag, index) => index < NUMBERED_TAGS || picked(tag)
  )

  const overflow = tags.filter(
    (tag, index) => index >= NUMBERED_TAGS && !picked(tag)
  )

  const [searching, setSearching] = useState(false)
  const mod = isMac() ? "⌘" : "Ctrl"

  const onTagClick = (tag: string, event: MouseEvent) =>
    setState((current) => ({
      ...current,
      ...clickTag(
        current,
        tag,
        // ⌘-click adds, as in Finder (Ctrl-click opens the context menu on
        // macOS); Ctrl elsewhere.
        (isMac() ? event.metaKey : event.ctrlKey)
          ? "add"
          : event.shiftKey
            ? "hide"
            : "only"
      ),
      // Deselecting everything later leaves it open.
      open: true,
    }))

  return (
    <div className="flex flex-col gap-2 border-b px-3 py-2">
      <div className="flex items-start gap-1">
        {/* The keys show on hover, after a pause, rather than as text. */}
        <TooltipProvider delay={600}>
          <div className="flex min-w-0 flex-1 flex-wrap gap-1">
            {tags.length === 0 ? (
              <p className="py-0.5 text-xs text-muted-foreground">
                No tags yet. Tag a chat with the tag button in its header, or
                press {isMac() ? "⌘" : "Ctrl"}+T with it selected, to filter by
                tags.
              </p>
            ) : null}
            {shownTags.map((tag, index) => {
              const shown = state.included.includes(tag)
              const hidden = state.excluded.includes(tag)

              return (
                <Tooltip key={tag}>
                  <TagContextMenu tag={tag}>
                    <TooltipTrigger
                      render={
                        <Button
                          size="xs"
                          variant={
                            shown
                              ? "default"
                              : hidden
                                ? "destructive"
                                : "outline"
                          }
                          aria-label={`${tag}: ${shown ? "shown" : hidden ? "hidden" : "not filtered"}`}
                          className={cn(hidden && "line-through")}
                          onClick={(event) => onTagClick(tag, event)}
                        />
                      }
                    >
                      {tag}
                      <span className="tabular-nums opacity-60">
                        {counts.get(tag)}
                      </span>
                    </TooltipTrigger>
                  </TagContextMenu>
                  <TooltipContent>
                    {index < NUMBERED_TAGS ? `${mod}+${index + 1}. ` : null}
                    {mod}-click to add to selection, shift-click to hide
                  </TooltipContent>
                </Tooltip>
              )
            })}
            {overflow.length > 0 ? (
              <Popover open={searching} onOpenChange={setSearching}>
                <PopoverTrigger
                  render={
                    <Button
                      size="xs"
                      variant="ghost"
                      aria-label={`${overflow.length} more ${overflow.length === 1 ? "tag" : "tags"}`}
                      className="text-muted-foreground"
                    />
                  }
                >
                  +{overflow.length}
                </PopoverTrigger>
                <PopoverContent align="start" className="w-56 p-0">
                  <Command>
                    <CommandInput placeholder="Find a tag" />
                    <CommandList>
                      <CommandEmpty>No tags found.</CommandEmpty>
                      {overflow.map((tag) => (
                        <CommandItem
                          key={tag}
                          value={tag}
                          onSelect={() => {
                            setSearching(false)
                            setState((current) => ({
                              ...current,
                              ...clickTag(current, tag, "add"),
                            }))
                          }}
                        >
                          {tag}
                          <CommandShortcut className="tabular-nums">
                            {counts.get(tag)}
                          </CommandShortcut>
                        </CommandItem>
                      ))}
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            ) : null}
          </div>
        </TooltipProvider>
        {/* Clearing is the only way to close it while it filters: with one
            tag on, clicking it again clears it, so the button waits for two. */}
        {activeCount === 1 ? null : (
          <Button
            size="xs"
            variant="ghost"
            className="shrink-0 text-muted-foreground"
            onClick={() =>
              setState((current) => ({
                ...current,
                ...noTagFilter,
                open: false,
              }))
            }
          >
            {activeCount > 1 ? "Clear" : "Close"}
          </Button>
        )}
      </div>
      {included.length >= 2 ? (
        <div className="flex items-center gap-1">
          <span className="text-xs text-muted-foreground">Show chats with</span>
          {(["any", "all"] as const).map((match) => (
            <Button
              key={match}
              size="xs"
              variant={state.match === match ? "secondary" : "ghost"}
              aria-pressed={state.match === match}
              onClick={() => setState((current) => ({ ...current, match }))}
            >
              {match === "any" ? "Any of them" : "All of them"}
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
