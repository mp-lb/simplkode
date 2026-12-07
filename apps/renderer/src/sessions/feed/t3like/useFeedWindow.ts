import type { SessionId } from "@mp-lb/simplkode-sessions"
import * as Stream from "effect/Stream"
import { useMemo } from "react"
import { useLiveStream } from "../../../server/useLiveStream"
import { useSessionsConnection } from "../../../server/useSessionsConnection"
import type { FeedWindow } from "./FeedWindow"
import { foldFeedWindow } from "./foldFeedWindow"

/**
 * What the T3-like feed is built from, live, with `earlierPages` older
 * history pages; null until its snapshot arrives. Asking for more pages keeps
 * showing the current window until the wider one arrives.
 */
export function useFeedWindow(
  id: SessionId,
  earlierPages: number
): FeedWindow | null {
  const connection = useSessionsConnection()

  const stream = useMemo(
    () =>
      connection
        ? connection.client
            .watchFeed({ id, earlierPages })
            .pipe(
              Stream.map((event) => ({ sessionId: id, earlierPages, event }))
            )
        : null,
    [connection, id, earlierPages]
  )

  const shown = useLiveStream(stream, null, foldFeedWindow, {
    resetOnStart: false,
  })
  // Another session's window stays until this one's snapshot replaces it.
  return shown?.sessionId === id ? shown : null
}
