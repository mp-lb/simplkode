import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useEffect } from "react"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { useSessionLabels } from "./data/useSessionLabels"
import { isUnread } from "./sidebar/isUnread"

/**
 * Marks the open session read whenever it has a reply the user hasn't read:
 * on opening it, and as the agent writes while it's open.
 */
export function useMarkRead(id: SessionId, lastReplyAt: string | null) {
  const connection = useSessionsConnection()
  const unread = isUnread({ lastReplyAt }, useSessionLabels().get(id))

  useEffect(() => {
    if (unread && connection)
      void callSessions(connection.app.markRead({ id, read: true }))
  }, [unread, connection, id])
}
