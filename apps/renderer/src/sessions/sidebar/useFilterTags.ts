import { useMemo } from "react"
import { useSessionLabels } from "../data/useSessionLabels"
import { rankTags } from "./rankTags"

/**
 * The tags the filter offers, most used first (rankTags). A tag only
 * archived chats have doesn't count until one comes back.
 */
export function useFilterTags(): ReadonlyArray<string> {
  const labels = useSessionLabels()

  return useMemo(() => rankTags(labels.values()), [labels])
}
