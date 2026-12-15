import { useMemo } from "react"
import { useAtom } from "jotai"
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
import { ClearFiltersButton } from "./ClearFiltersButton"
import { type TagClickModifiers, tagClickAction } from "./tagClickAction"
import { clickTag, NUMBERED_TAGS } from "./tagFilter"
import { tagFilterAtom } from "./tagFilterAtom"
import { TagFilterChipContent } from "./TagFilterChipContent"
import { TagOverflowMenu } from "./TagOverflowMenu"
import { useFitFilterTags } from "./useFitFilterTags"
import { usePinnedTagDrag } from "./usePinnedTagDrag"

type TagFilterPanelProps = {
  /** Pinned first, then repos, then most used (rankTags). */
  tags: ReadonlyArray<string>
  /** How many chats have each tag, shown after it. */
  counts: ReadonlyMap<string, number>
  /** The pinned tags, in order; they lead `tags`. */
  pinned: ReadonlyArray<string>
  /** Which tags are repos' slugs. */
  repos: ReadonlySet<string>
  onClear: (() => void) | undefined
}

/**
 * The tag filter, in the sidebar's filters. Tags work like tabs:
 * a click shows just that tag, ⌘/Ctrl-click adds one, and shift-click hides
 * chats with one (struck through). Tags come pinned first (up to nine), then
 * repos, then most used, with the first nine on mod+1 to mod+9. As many as
 * fit show on one line, and any picked tag stays visible (wrapping only once
 * picked tags alone exceed one line). Overflow tags sit behind a +N button
 * (TagOverflowMenu, also opened with mod+shift+f) that lists and searches
 * every tag. With two or more shown, All or Any says whether chats need all
 * of them or one.
 */
export function TagFilterPanel(props: TagFilterPanelProps) {
  // Without tags there's nothing to filter by (and no filterByTag shortcut).
  if (props.tags.length === 0) {
    return props.onClear ? <ClearFiltersButton onClear={props.onClear} /> : null
  }

  return <TagFilterStrip {...props} />
}

function TagFilterStrip({
  tags,
  counts,
  pinned,
  repos,
  onClear,
}: TagFilterPanelProps) {
  const [state, setState] = useAtom(tagFilterAtom)

  const included = useMemo(
    () => state.included.filter((tag) => tags.includes(tag)),
    [state.included, tags]
  )

  const excluded = useMemo(
    () => state.excluded.filter((tag) => tags.includes(tag)),
    [state.excluded, tags]
  )

  const {
    containerRef,
    measurementRef,
    clearRef,
    shownTags,
    overflowTags,
    wraps,
  } = useFitFilterTags({
    tags,
    counts,
    pinned,
    repos,
    included,
    excluded,
    showClear: !!onClear,
  })

  const mod = isMac() ? "⌘" : "Ctrl"
  const numberKeys = useShortcutBinding("filterByTagNumber") !== null
  const drag = usePinnedTagDrag(pinned)

  const pickTag = (tag: string, modifiers: TagClickModifiers) =>
    setState((current) => ({
      ...current,
      ...clickTag(current, tag, tagClickAction(modifiers)),
    }))

  return (
    <div className="flex flex-col gap-2">
      <div className="relative min-w-0">
        {/* The keys show on hover, after a pause, rather than as text. */}
        <TooltipProvider delay={600}>
          <div
            ref={containerRef}
            data-tag-filter-strip
            className={cn(
              "flex min-w-0 items-center gap-1",
              wraps ? "flex-wrap" : "flex-nowrap"
            )}
          >
            {shownTags.map((tag) => {
              const rankIndex = tags.indexOf(tag)
              const shown = included.includes(tag)
              const hidden = excluded.includes(tag)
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
                      <TagFilterChipContent
                        tag={tag}
                        pinned={isPinned}
                        repo={isRepo}
                        count={counts.get(tag) ?? 0}
                      />
                    </TooltipTrigger>
                  </TagContextMenu>
                  <TooltipContent>
                    {numberKeys && rankIndex < NUMBERED_TAGS
                      ? `${mod}+${rankIndex + 1}. `
                      : null}
                    {mod}-click to add to selection, shift-click to hide
                  </TooltipContent>
                </Tooltip>
              )
            })}
            <TagOverflowMenu
              tags={tags}
              overflowCount={overflowTags.length}
              anchorRef={containerRef}
              counts={counts}
              pinned={pinned}
              repos={repos}
              included={included}
              excluded={excluded}
              onPick={pickTag}
            />
            {onClear && <ClearFiltersButton ref={clearRef} onClear={onClear} />}
          </div>
        </TooltipProvider>
        {/* Clipped invisible strip measuring every chip and +N width before paint. */}
        <div
          aria-hidden="true"
          className="pointer-events-none invisible absolute inset-0 overflow-hidden"
        >
          <div
            ref={measurementRef}
            data-tag-filter-measure
            className="flex w-max flex-nowrap items-center gap-1 whitespace-nowrap"
          >
            {tags.map((tag) => (
              <Button key={tag} size="xs" variant="ghost" tabIndex={-1}>
                <TagFilterChipContent
                  tag={tag}
                  pinned={pinned.includes(tag)}
                  repo={repos.has(tag)}
                  count={counts.get(tag) ?? 0}
                />
              </Button>
            ))}
            {tags.map((_, index) => (
              <Button
                key={`overflow-${index + 1}`}
                size="xs"
                variant="ghost"
                tabIndex={-1}
                className="text-muted-foreground"
              >
                +{index + 1}
              </Button>
            ))}
          </div>
        </div>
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
