import { useMemo } from "react"
import { useSessionLabels } from "../data/useSessionLabels"
import { usePinnedTags } from "../tags/usePinnedTags"
import { countTags, rankTags } from "./rankTags"

/**
 * The tags the filter offers, pinned ones first and then the most used
 * (rankTags), how many chats in use have each (countTags), and which are
 * pinned. A tag only archived chats have doesn't count until one comes
 * back; a pinned one is offered regardless.
 */
export function useFilterTags(now: number): {
  tags: ReadonlyArray<string>
  counts: ReadonlyMap<string, number>
  pinned: ReadonlyArray<string>
} {
  const labels = useSessionLabels()
  const pinned = usePinnedTags()

  return useMemo(() => {
    const counts = countTags(labels.values(), now)

    return { tags: rankTags(counts, pinned), counts, pinned }
  }, [labels, now, pinned])
}
