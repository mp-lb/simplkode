import type { FeedState } from "@mp-lb/simplcode-sessions"
import { useMemo } from "react"
import { useSessionsConnection } from "../../../server/useSessionsConnection"
import { useIncrementalTimelineEntries } from "./hooks/useIncrementalTimelineEntries"
import type { TimelineEntry } from "./session-logic"

const noOptimisticMessages: never[] = []

/**
 * T3's timeline entries for a session's feed state, derived incrementally as
 * T3's chat view does. Simplcode has no optimistic sends: the composer waits
 * for the engine. Attachment URLs resolve against the server, so the rows can
 * load them.
 */
export function useTimelineEntries(
  sessionId: string,
  feed: FeedState
): TimelineEntry[] {
  const httpBaseUrl = useSessionsConnection()?.httpBaseUrl
  // Over remote control (a null base) the server's HTTP isn't reachable, so
  // attachments show without their images.
  const attachmentUrlById = useMemo(
    () =>
      new Map(
        httpBaseUrl === null
          ? []
          : Object.entries(feed.attachmentUrls).map(([id, url]) => [
              id,
              httpBaseUrl ? new URL(url, httpBaseUrl).toString() : url,
            ])
      ),
    [feed.attachmentUrls, httpBaseUrl]
  )

  return useIncrementalTimelineEntries(sessionId, {
    visibleTurnItems: feed.visibleTurnItems,
    optimisticMessages: noOptimisticMessages,
    attachmentUrlById,
    attempts: feed.attempts,
    nodes: feed.nodes,
  })
}
