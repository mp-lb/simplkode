import type { SessionId } from "@mp-lb/simplkode-sessions"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { useUndoHandler } from "../../undo/useUndoHandler"
import { useWakeSession } from "./useWakeSession"

type SnoozeUndoProps = {
  /** Snoozes a chat the way the sidebar does, moving the selection off it. */
  readonly snoozeSession: (id: SessionId, until: Date, note: string) => void
  readonly select: (id: SessionId) => void
}

/**
 * Undo and redo for snoozing and waking. Undoing a snooze puts back the
 * earlier snooze (or none) and snooze note, and selects the chat; a pin that snoozing took off
 * stays off, as with archiving. Undoing a wake snoozes the chat again until
 * the same time. Redo snoozes or wakes again the usual way.
 */
export function useSnoozeUndo({ snoozeSession, select }: SnoozeUndoProps) {
  const connection = useSessionsConnection()
  const wakeSession = useWakeSession()

  const setSnooze = (id: SessionId, until: string | null, note?: string) => {
    if (connection)
      void callSessions(connection.app.snooze({ id, until, note }))
  }

  useUndoHandler("chat.snoozed", {
    undo: ({ details }) => {
      setSnooze(details.sessionId, details.previousUntil, details.previousNote)
      select(details.sessionId)
    },
    redo: ({ details }) =>
      snoozeSession(details.sessionId, new Date(details.until), details.note),
  })

  useUndoHandler("chat.woken", {
    undo: ({ details }) => setSnooze(details.sessionId, details.snoozedUntil),
    redo: ({ details }) => wakeSession(details.sessionId),
  })
}
