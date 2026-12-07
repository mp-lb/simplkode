import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useSetAtom } from "jotai"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { recordUndoAtom } from "../../undo/recordUndoAtom"
import { useSessionLabels } from "../data/useSessionLabels"

/**
 * Pins or unpins a chat, as the pin buttons, menu and shortcut do. Each
 * change can be undone; unpinning remembers where the chat sat among the
 * pinned, so undoing puts it back there.
 */
export function usePinSession() {
  const connection = useSessionsConnection()
  const labels = useSessionLabels()
  const recordUndo = useSetAtom(recordUndoAtom)

  return (sessionId: SessionId, pinned: boolean) => {
    if (!connection) return
    const current = labels.get(sessionId)
    if ((current?.pinnedAt != null) === pinned) return

    void callSessions(connection.app.pin({ id: sessionId, pinned }))
    recordUndo(
      pinned
        ? { eventType: "chat.pinned", details: { sessionId } }
        : {
            eventType: "chat.unpinned",
            details: { sessionId, pinPosition: current?.pinPosition ?? null },
          }
    )
  }
}
