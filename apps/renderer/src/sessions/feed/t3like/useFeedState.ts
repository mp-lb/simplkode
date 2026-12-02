import {
  applyFeedEvent,
  type FeedEvent,
  type FeedState,
  type SessionId,
} from "@mp-lb/simplcode-sessions"
import { useMemo } from "react"
import { useLiveStream } from "../../../server/useLiveStream"
import { useSessionsConnection } from "../../../server/useSessionsConnection"

/** What the T3-like feed is built from, live; null until its snapshot arrives. */
export function useFeedState(id: SessionId): FeedState | null {
  const connection = useSessionsConnection()

  const stream = useMemo(
    () => (connection ? connection.client.watchFeed({ id }) : null),
    [connection, id]
  )

  return useLiveStream<FeedEvent, FeedState | null>(
    stream,
    null,
    applyFeedEvent
  )
}
