import { useMemo } from "react"
import { useSessionLabels } from "../data/useSessionLabels"
import { useDrafts } from "../drafts/useDrafts"
import { usePinnedTags } from "./usePinnedTags"

/**
 * Every tag on any session or new-chat draft, and every pinned tag, sorted.
 * There's no registry: a tag exists while a session or draft has it or it's
 * pinned.
 */
export function useAllTags(): ReadonlyArray<string> {
  const labels = useSessionLabels()
  const { byId: draftsById } = useDrafts()
  const pinned = usePinnedTags()

  return useMemo(
    () =>
      [
        ...new Set([
          ...pinned,
          ...[...labels.values()].flatMap((l) => l.tags),
          ...[...(draftsById?.values() ?? [])].flatMap((draft) =>
            draft.sessionId === null ? draft.tags : []
          ),
        ]),
      ].sort((a, b) => a.localeCompare(b)),
    [labels, draftsById, pinned]
  )
}
