import { useAtom } from "jotai"
import { matchesTagFilter, noTagFilter } from "../sessions/sidebar/tagFilter"
import { tagFilterAtom } from "../sessions/sidebar/tagFilterAtom"

/**
 * Makes sure the sidebar shows a chat or draft with these filter tags:
 * clears the tag filter when it would hide it, and leaves it alone otherwise.
 */
export function useRevealInSidebar(): (tags: ReadonlyArray<string>) => void {
  const [filter, setFilter] = useAtom(tagFilterAtom)

  return (tags) => {
    if (!matchesTagFilter(tags, filter)) setFilter(noTagFilter)
  }
}
