import type { SessionLabels } from "@mp-lb/simplkode-app"
import { useMemo } from "react"
import { useSessionLabels } from "../data/useSessionLabels"
import { useSessionList } from "../data/useSessionList"
import { rankRecent } from "./rankRecent"

/**
 * The names (`pick` gives a session's, such as its tags) the newest
 * sessions were started with most, and most lately; see rankRecent. A
 * session's labels are saved when it starts, so each counts as one use.
 * `pick` must keep its identity across renders.
 */
export function useRecent(
  pick: (labels: SessionLabels) => ReadonlyArray<string>
): ReadonlyArray<string> {
  const sessions = useSessionList()
  const labels = useSessionLabels()

  return useMemo(
    () =>
      rankRecent(
        sessions.flatMap((session) => {
          const own = labels.get(session.id)

          return own ? [{ createdAt: session.createdAt, names: pick(own) }] : []
        })
      ),
    [sessions, labels, pick]
  )
}
