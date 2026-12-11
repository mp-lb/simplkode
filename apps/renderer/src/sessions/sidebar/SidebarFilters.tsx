import { useSetAtom } from "jotai"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useShortcut } from "../../shortcuts/useShortcut"
import { useShortcutLabel } from "../../shortcuts/useShortcutLabel"
import { noTagFilter } from "./tagFilter"
import { tagFilterAtom } from "./tagFilterAtom"
import { TagFilterPanel } from "./TagFilterPanel"

/**
 * The top of the sidebar: the tag filter when any chat has tags, and Clear
 * filters (mod+u) below it while it hides anything. Finding a chat by name is the command
 * palette's job (mod+f).
 */
export function SidebarFilters({
  tags,
  counts,
  pinned,
  repos,
  filtering,
}: {
  tags: ReadonlyArray<string>
  counts: ReadonlyMap<string, number>
  pinned: ReadonlyArray<string>
  /** Which tags are repos' slugs. */
  repos: ReadonlySet<string>
  /** Whether the tag filter hides anything. */
  filtering: boolean
}) {
  const setTagFilter = useSetAtom(tagFilterAtom)
  const clear = () => setTagFilter(noTagFilter)

  useShortcut("clearFilters", clear)
  const clearKeys = useShortcutLabel("clearFilters")

  if (tags.length === 0 && !filtering) return null

  return (
    <div className="flex flex-col gap-1 px-3 py-2">
      <TagFilterPanel
        tags={tags}
        counts={counts}
        pinned={pinned}
        repos={repos}
      />
      {filtering ? (
        <div>
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  className="px-2 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
                  onClick={clear}
                />
              }
            >
              Clear filters
            </TooltipTrigger>
            <TooltipContent>{clearKeys}</TooltipContent>
          </Tooltip>
        </div>
      ) : null}
    </div>
  )
}
