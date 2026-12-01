import { useMemo } from "react"
import { useSessionLabels } from "../data/useSessionLabels"
import { countTags, rankTags } from "./rankTags"

/**
 * The tags the filter offers, most used first (rankTags), and how many
 * chats have each. A tag only archived chats have doesn't count until one
 * comes back.
 */
export function useFilterTags(): {
  tags: ReadonlyArray<string>
  counts: ReadonlyMap<string, number>
} {
  const labels = useSessionLabels()

  return useMemo(() => {
    const counts = countTags(labels.values())

    return { tags: rankTags(counts), counts }
  }, [labels])
}
