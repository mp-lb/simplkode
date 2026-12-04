import { useAtom } from "jotai"
import { Pin } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { isMac } from "../../shortcuts/isMac"
import { useShortcutBinding } from "../../shortcuts/useShortcutBinding"
import { TagContextMenu } from "../tags/TagContextMenu"
import { TagIcon } from "../tags/TagIcon"
import { type TagClickModifiers, tagClickAction } from "./tagClickAction"
import { clickTag, NUMBERED_TAGS } from "./tagFilter"
import { tagFilterAtom } from "./tagFilterAtom"
import { TagOverflowMenu } from "./TagOverflowMenu"
import { usePinnedTagDrag } from "./usePinnedTagDrag"

/**
 * The tag filter, in the sidebar's filters. Tags work like tabs:
 * a click shows just that tag, ⌘/Ctrl-click adds one, and shift-click hides
 * chats with one (struck through). Tags come most used first; the first
 * five show, on mod+1 to mod+5, and so does any picked tag. The rest are
 * behind a +N button (TagOverflowMenu) that searches them: picking one
 * works like clicking a chip, and it shows while it's picked. With two or
 * more shown, All or Any says whether chats need all of them or one.
 * Pinned tags (from the tag's right-click menu, or the overflow's pin
 * buttons) come first, marked with a pin, and stay even with no chats; drag
 * them to reorder. A chat's repos count as its tags: their slugs come next,
 * marked with a folder rather than a hash, before other tags.
 */
export function TagFilterPanel({
  tags,
  counts,
  pinned,
  repos,
}: {
  /** Pinned first, then repos, then most used (rankTags). */
  tags: ReadonlyArray<string>
  /** How many chats have each tag, shown after it. */
  counts: ReadonlyMap<string, number>
  /** The pinned tags, in order; they lead `tags`. */
  pinned: ReadonlyArray<string>
  /** Which tags are repos' slugs. */
  repos: ReadonlySet<string>
}) {
  const [state, setState] = useAtom(tagFilterAtom)
  const included = state.included.filter((tag) => tags.includes(tag))

  const picked = (tag: string) =>
    state.included.includes(tag) || state.excluded.includes(tag)

  const shownTags = tags.filter(
    (tag, index) => index < NUMBERED_TAGS || picked(tag)
  )

  const overflow = tags.filter(
    (tag, index) => index >= NUMBERED_TAGS && !picked(tag)
  )

  const mod = isMac() ? "⌘" : "Ctrl"
  const numberKeys = useShortcutBinding("filterByTagNumber") !== null
  const drag = usePinnedTagDrag(pinned)

  const pickTag = (tag: string, modifiers: TagClickModifiers) =>
    setState((current) => ({
      ...current,
      ...clickTag(current, tag, tagClickAction(modifiers)),
    }))

  // Without tags there's nothing to filter by.
  if (tags.length === 0) return null

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start gap-1">
        {/* The keys show on hover, after a pause, rather than as text. */}
        <TooltipProvider delay={600}>
          <div className="flex min-w-0 flex-1 flex-wrap gap-1">
            {shownTags.map((tag, index) => {
              const shown = state.included.includes(tag)
              const hidden = state.excluded.includes(tag)
              const isPinned = pinned.includes(tag)
              const isRepo = repos.has(tag)
              const dropEdge = drag.drop?.tag === tag ? drag.drop.edge : null

              return (
                <Tooltip key={tag}>
                  <TagContextMenu tag={tag} repo={isRepo}>
                    <TooltipTrigger
                      render={
                        <Button
                          size="xs"
                          variant={
                            shown ? "default" : hidden ? "destructive" : "ghost"
                          }
                          aria-label={`${tag}${isRepo ? " (repo)" : ""}${isPinned ? " (pinned)" : ""}: ${shown ? "shown" : hidden ? "hidden" : "not filtered"}`}
                          className={cn(
                            hidden && "line-through",
                            drag.dragging === tag && "opacity-50",
                            // A line where the dragged tag would land, in the gap.
                            dropEdge &&
                              "relative after:pointer-events-none after:absolute after:inset-y-0 after:w-0.5 after:bg-primary",
                            dropEdge === "before" && "after:-left-[3px]",
                            dropEdge === "after" && "after:-right-[3px]"
                          )}
                          onClick={(event) => pickTag(tag, event)}
                          {...(isPinned ? drag.chipProps(tag) : {})}
                        />
                      }
                    >
                      {isPinned ? (
                        <Pin aria-hidden className="size-3 opacity-60" />
                      ) : null}
                      <TagIcon repo={isRepo} className="size-3 opacity-60" />
                      {tag}
                      {/* None for a tag only snoozed chats, or none, have. */}
                      {counts.get(tag) ? (
                        <span className="tabular-nums opacity-60">
                          {counts.get(tag)}
                        </span>
                      ) : null}
                    </TooltipTrigger>
                  </TagContextMenu>
                  <TooltipContent>
                    {numberKeys && index < NUMBERED_TAGS
                      ? `${mod}+${index + 1}. `
                      : null}
                    {mod}-click to add to selection, shift-click to hide
                  </TooltipContent>
                </Tooltip>
              )
            })}
            {overflow.length > 0 ? (
              <TagOverflowMenu
                tags={overflow}
                counts={counts}
                pinned={pinned}
                repos={repos}
                onPick={pickTag}
              />
            ) : null}
          </div>
        </TooltipProvider>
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
