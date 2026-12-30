import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useEffect } from "react"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { useSessionLabels } from "./data/useSessionLabels"
import { hasWoken } from "./sidebar/hasWoken"
import { isUnread } from "./sidebar/isUnread"
import { useNow } from "./sidebar/useNow"
import { useWindowFocused } from "./useWindowFocused"

/**
 * Marks the open session read whenever it has a reply the user hasn't read,
 * or its snooze ended since they last read it: on opening it, and as the
 * agent writes or the snooze ends while it's open. A snooze that ends while
 * the user is in another app waits until they're back, so they see it. Seeing
 * it clears the ended snooze, rather than relying on this device's clock
 * agreeing with the chat's computer's.
 */
export function useMarkRead(id: SessionId, lastReplyAt: string | null) {
  const connection = useSessionsConnection()
  const labels = useSessionLabels().get(id)
  const focused = useWindowFocused()

  const now = useNow((at) => {
    const until = labels?.snoozedUntil ? Date.parse(labels.snoozedUntil) : NaN

    return until > at ? until : null
  })

  const unread = isUnread({ lastReplyAt }, labels)
  const seenAwake = focused && hasWoken(labels, now)

  useEffect(() => {
    if (unread && connection)
      void callSessions(connection.app.markRead({ id, read: true }))
  }, [unread, connection, id])

  useEffect(() => {
    if (seenAwake && connection)
      void callSessions(connection.app.snooze({ id, until: null }))
  }, [seenAwake, connection, id])
}
