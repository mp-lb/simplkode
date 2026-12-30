import type { SessionId } from "@mp-lb/simplkode-sessions"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { useSessionLabels } from "../data/useSessionLabels"

/**
 * Wakes a snoozed chat as the user replies to it or answers its agent. Call
 * it as the reply goes out, not once it has arrived, so the chat moves at once.
 */
export function useWakeOnReply(id: SessionId) {
  const connection = useSessionsConnection()
  const snoozed = useSessionLabels().get(id)?.snoozedUntil != null

  return () => {
    if (connection && snoozed)
      void callSessions(connection.app.snooze({ id, until: null }))
  }
}
