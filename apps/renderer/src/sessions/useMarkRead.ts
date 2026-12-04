import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useEffect } from "react"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { useSessionLabels } from "./data/useSessionLabels"
import { hasWoken } from "./sidebar/hasWoken"
import { isUnread } from "./sidebar/isUnread"

/**
 * Marks the open session read whenever it has a reply the user hasn't read,
 * or its snooze ended since they last read it: on opening it, and as the
 * agent writes while it's open.
 */
export function useMarkRead(id: SessionId, lastReplyAt: string | null) {
  const connection = useSessionsConnection()
  const labels = useSessionLabels().get(id)
  const unread = isUnread({ lastReplyAt }, labels)
  const snoozedUntil = labels?.snoozedUntil ?? null
  const readAt = labels?.readAt ?? null

  useEffect(() => {
    const woken = hasWoken({ snoozedUntil, readAt }, Date.now())
    if ((unread || woken) && connection)
      void callSessions(connection.app.markRead({ id, read: true }))
  }, [unread, snoozedUntil, readAt, connection, id])
}
