import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useSetAtom } from "jotai"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { recordUndoAtom } from "../../undo/recordUndoAtom"
import { useSessionLabels } from "../data/useSessionLabels"
import { isSnoozed } from "../sidebar/isSnoozed"

/** Wakes a snoozed chat, as Wake now does. Undoing snoozes it again until the same time. */
export function useWakeSession() {
  const connection = useSessionsConnection()
  const labels = useSessionLabels()
  const recordUndo = useSetAtom(recordUndoAtom)

  return (sessionId: SessionId) => {
    const current = labels.get(sessionId)
    if (!connection || !isSnoozed(current, Date.now())) return

    void callSessions(connection.app.snooze({ id: sessionId, until: null }))
    recordUndo({
      eventType: "chat.woken",
      details: { sessionId, snoozedUntil: current?.snoozedUntil ?? "" },
    })
  }
}
