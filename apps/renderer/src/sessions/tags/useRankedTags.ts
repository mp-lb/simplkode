import { useMemo, useState } from "react"
import { useSessionLabels } from "../data/useSessionLabels"
import { countTags, rankTags } from "../sidebar/rankTags"
import { useAllTags } from "./useAllTags"
import { usePinnedTags } from "./usePinnedTags"

/**
 * Every tag (useAllTags) in the order the sidebar filter ranks them: pinned
 * ones first, then the most used, then alphabetically (rankTags), with how
 * many chats in use have each (countTags). Tags only archived or snoozed
 * chats have still come, last among their count.
 */
export function useRankedTags(): {
  tags: ReadonlyArray<string>
  counts: ReadonlyMap<string, number>
} {
  const all = useAllTags()
  const labels = useSessionLabels()
  const pinned = usePinnedTags()
  // Which chats are snoozed, as of when the editor opened.
  const [now] = useState(() => Date.now())

  return useMemo(() => {
    const counts = new Map(all.map((tag) => [tag, 0]))
    for (const [tag, count] of countTags(labels.values(), now))
      counts.set(tag, count)

    return { tags: rankTags(counts, pinned), counts }
  }, [all, labels, pinned, now])
}
