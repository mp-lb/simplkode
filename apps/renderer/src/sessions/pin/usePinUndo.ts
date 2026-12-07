import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { useUndoHandler } from "../../undo/useUndoHandler"
import { usePinSession } from "./usePinSession"

/**
 * Undo and redo for pinning. Undoing a pin unpins (what pinning also did,
 * waking or unarchiving the chat, stays); undoing an unpin pins the chat
 * back in its place. Redo pins or unpins again the usual way.
 */
export function usePinUndo() {
  const connection = useSessionsConnection()
  const pinSession = usePinSession()

  useUndoHandler("chat.pinned", {
    undo: ({ details }) => {
      if (connection)
        void callSessions(
          connection.app.pin({ id: details.sessionId, pinned: false })
        )
    },
    redo: ({ details }) => pinSession(details.sessionId, true),
  })

  useUndoHandler("chat.unpinned", {
    undo: ({ details: { sessionId, pinPosition } }) => {
      if (!connection) return
      const { app } = connection

      void callSessions(app.pin({ id: sessionId, pinned: true })).then(
        (result) => {
          if (result.ok && pinPosition !== null)
            void callSessions(
              app.movePin({ id: sessionId, position: pinPosition })
            )
        }
      )
    },
    redo: ({ details }) => pinSession(details.sessionId, false),
  })
}
