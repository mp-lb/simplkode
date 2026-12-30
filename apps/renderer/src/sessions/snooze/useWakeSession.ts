import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useSetAtom } from "jotai"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { recordUndoAtom } from "../../undo/recordUndoAtom"
import { useSessionLabels } from "../data/useSessionLabels"
import { isSnoozed } from "../sidebar/isSnoozed"

/**
 * Wakes a snoozed chat, as Wake now does. Undoing snoozes it again until the
 * same time, unless that has passed.
 */
export function useWakeSession() {
  const connection = useSessionsConnection()
  const labels = useSessionLabels()
  const recordUndo = useSetAtom(recordUndoAtom)

  return (sessionId: SessionId) => {
    const current = labels.get(sessionId)
    if (!connection || !current?.snoozedUntil) return

    void callSessions(connection.app.snooze({ id: sessionId, until: null }))

    if (!isSnoozed(current, Date.now())) return
    recordUndo({
      eventType: "chat.woken",
      details: { sessionId, snoozedUntil: current.snoozedUntil },
    })
  }
}
