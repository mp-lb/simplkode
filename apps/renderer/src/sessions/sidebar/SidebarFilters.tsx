import { useAtom, useSetAtom } from "jotai"
import { Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useShortcut } from "../../shortcuts/useShortcut"
import { useShortcutLabel } from "../../shortcuts/useShortcutLabel"
import { chatSearchAtom } from "./chatSearchAtom"
import { noTagFilter } from "./tagFilter"
import { tagFilterAtom } from "./tagFilterAtom"
import { TagFilterPanel } from "./TagFilterPanel"

/**
 * The top of the sidebar, always there: a search box, then the tag filter
 * when any chat has tags. Clear (mod+u), shown while anything filters,
 * clears both.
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
  /** Whether the search or the tag filter hides anything. */
  filtering: boolean
}) {
  const [search, setSearch] = useAtom(chatSearchAtom)
  const setTagFilter = useSetAtom(tagFilterAtom)

  const clear = () => {
    setSearch("")
    setTagFilter(noTagFilter)
  }

  useShortcut("clearFilters", clear)
  const clearKeys = useShortcutLabel("clearFilters")
  const searchKeys = useShortcutLabel("searchChats")

  return (
    <div className="flex flex-col gap-2 px-3 py-2">
      <div className="flex items-center gap-1">
        <label className="flex h-7 min-w-0 flex-1 items-center gap-1.5 text-xs text-muted-foreground">
          <Search className="size-3.5 shrink-0" />
          <input
            type="search"
            data-chat-search
            value={search}
            placeholder={
              searchKeys ? `Search chats (${searchKeys})` : "Search chats"
            }
            aria-label="Search chats"
            className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape" && search !== "") {
                event.preventDefault()
                event.stopPropagation()
                setSearch("")
              }
            }}
          />
        </label>
        {filtering ? (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  size="xs"
                  variant="ghost"
                  className="shrink-0 text-muted-foreground"
                  onClick={clear}
                />
              }
            >
              Clear
            </TooltipTrigger>
            <TooltipContent>
              Clear filters
              <span className="text-muted-foreground"> {clearKeys}</span>
            </TooltipContent>
          </Tooltip>
        ) : null}
      </div>
      <TagFilterPanel
        tags={tags}
        counts={counts}
        pinned={pinned}
        repos={repos}
      />
    </div>
  )
}
