import { useMemo } from "react"
import { useSessionLabels } from "../data/useSessionLabels"

/**
 * The tags the filter offers: those on chats that aren't archived, sorted.
 * A tag only archived chats have doesn't count until one comes back.
 */
export function useFilterTags(): ReadonlyArray<string> {
  const labels = useSessionLabels()

  return useMemo(
    () =>
      [
        ...new Set(
          [...labels.values()]
            .filter((label) => !label.archived)
            .flatMap((label) => label.tags)
        ),
      ].sort((a, b) => a.localeCompare(b)),
    [labels]
  )
}
