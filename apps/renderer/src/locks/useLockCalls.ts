import type { LockName } from "@mp-lb/simplkode-app"
import type { SessionId } from "@mp-lb/simplkode-sessions"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"

/** The user's changes to a lock: releasing a claim, reordering the queue, deleting it. */
export function useLockCalls() {
  const connection = useSessionsConnection()

  return {
    release: (name: LockName, sessionId: SessionId) => {
      if (connection)
        void callSessions(connection.app.releaseLock({ name, sessionId }))
    },
    reorder: (name: LockName, sessionIds: ReadonlyArray<SessionId>) => {
      if (connection)
        void callSessions(
          connection.app.reorderLockQueue({ name, sessionIds: [...sessionIds] })
        )
    },
    remove: (name: LockName) => {
      if (connection) void callSessions(connection.app.deleteLock({ name }))
    },
  }
}
