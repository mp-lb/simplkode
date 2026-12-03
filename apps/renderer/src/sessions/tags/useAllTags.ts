import { useMemo } from "react"
import { useSessionLabels } from "../data/useSessionLabels"
import { usePinnedTags } from "./usePinnedTags"

/**
 * Every tag on any session, and every pinned tag, sorted. There's no
 * registry: a tag exists while a session has it or it's pinned.
 */
export function useAllTags(): ReadonlyArray<string> {
  const labels = useSessionLabels()
  const pinned = usePinnedTags()

  return useMemo(
    () =>
      [
        ...new Set([...pinned, ...[...labels.values()].flatMap((l) => l.tags)]),
      ].sort((a, b) => a.localeCompare(b)),
    [labels, pinned]
  )
}
