import type { Session, SessionId } from "@mp-lb/simplkode-sessions"
import { useSetAtom } from "jotai"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { recordUndoAtom } from "../../undo/recordUndoAtom"
import { useUndoHandler } from "../../undo/useUndoHandler"
import { useSessionLabels } from "../data/useSessionLabels"
import { isWorking } from "../isWorking"

/**
 * What a section heading's menu does to every chat in the section: archive
 * them (the server stops any still working first), unpin them, or stop the
 * working ones. Archiving and unpinning all can be undone in one go.
 * `beforeArchive` runs first, to move the selection off chats leaving.
 */
export function useSectionActions(
  beforeArchive: (ids: ReadonlySet<string>) => void
) {
  const connection = useSessionsConnection()
  const labels = useSessionLabels()
  const recordUndo = useSetAtom(recordUndoAtom)

  const setArchived = (ids: ReadonlyArray<SessionId>, archived: boolean) => {
    if (!connection) return
    for (const id of ids)
      void callSessions(connection.app.archive({ id, archived }))
  }

  const archiveAll = (ids: ReadonlyArray<SessionId>) => {
    if (!connection || ids.length === 0) return
    beforeArchive(new Set(ids))
    setArchived(ids, true)
    recordUndo({ eventType: "chats.archived", details: { sessionIds: ids } })
  }

  useUndoHandler("chats.archived", {
    undo: ({ details }) => setArchived(details.sessionIds, false),
    redo: ({ details }) => archiveAll(details.sessionIds),
  })

  const unpinAll = (ids: ReadonlyArray<SessionId>) => {
    if (!connection || ids.length === 0) return

    const chats = ids.map((sessionId) => ({
      sessionId,
      pinPosition: labels.get(sessionId)?.pinPosition ?? null,
    }))

    for (const id of ids)
      void callSessions(connection.app.pin({ id, pinned: false }))
    recordUndo({ eventType: "chats.unpinned", details: { chats } })
  }

  // Pins each back, then puts it where it sat among the pinned.
  useUndoHandler("chats.unpinned", {
    undo: ({ details }) => {
      if (!connection) return
      const { app } = connection

      for (const { sessionId, pinPosition } of details.chats)
        void callSessions(app.pin({ id: sessionId, pinned: true })).then(
          (result) => {
            if (result.ok && pinPosition !== null)
              void callSessions(
                app.movePin({ id: sessionId, position: pinPosition })
              )
          }
        )
    },
    redo: ({ details }) =>
      unpinAll(details.chats.map((chat) => chat.sessionId)),
  })

  const stopAll = (sessions: ReadonlyArray<Session>) => {
    if (!connection) return
    for (const session of sessions)
      if (isWorking(session))
        void callSessions(connection.client.stop({ id: session.id }))
  }

  return { archiveAll, unpinAll, stopAll }
}
