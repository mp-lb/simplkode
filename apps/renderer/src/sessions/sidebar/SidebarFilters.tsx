import { useSetAtom } from "jotai"
import { useShortcut } from "../../shortcuts/useShortcut"
import { noTagFilter } from "./tagFilter"
import { tagFilterAtom } from "./tagFilterAtom"
import { TagFilterPanel } from "./TagFilterPanel"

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

  if (tags.length === 0 && !filtering) return null

  return (
    <div className="px-3 py-2">
      <TagFilterPanel
        tags={tags}
        counts={counts}
        pinned={pinned}
        repos={repos}
        onClear={filtering ? clear : undefined}
      />
    </div>
  )
}
