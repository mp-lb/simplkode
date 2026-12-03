import type { FeedState } from "@mp-lb/simplcode-sessions"
import { useMemo } from "react"
import { useIncrementalTimelineEntries } from "./hooks/useIncrementalTimelineEntries"
import type { TimelineEntry } from "./session-logic"

const noOptimisticMessages: never[] = []

/**
 * T3's timeline entries for a session's feed state, derived incrementally as
 * T3's chat view does. Simplcode has no optimistic sends: the composer waits
 * for the engine.
 */
export function useTimelineEntries(
  sessionId: string,
  feed: FeedState
): TimelineEntry[] {
  const attachmentUrlById = useMemo(
    () => new Map(Object.entries(feed.attachmentUrls)),
    [feed.attachmentUrls]
  )

  return useIncrementalTimelineEntries(sessionId, {
    visibleTurnItems: feed.visibleTurnItems,
    optimisticMessages: noOptimisticMessages,
    attachmentUrlById,
    attempts: feed.attempts,
    nodes: feed.nodes,
  })
}
