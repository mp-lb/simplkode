import { useMemo } from "react"
import { useSessionLabels } from "../data/useSessionLabels"

/** Every tag on any session, sorted. There's no registry: a tag exists while a session has it. */
export function useAllTags(): ReadonlyArray<string> {
  const labels = useSessionLabels()

  return useMemo(
    () =>
      [...new Set([...labels.values()].flatMap((l) => l.tags))].sort((a, b) =>
        a.localeCompare(b)
      ),
    [labels]
  )
}
