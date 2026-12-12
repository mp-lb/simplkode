import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"

/** Signing in and out of the fleet, and trying a computer again. */
export function useFleetCalls() {
  const connection = useSessionsConnection()

  return {
    signIn: () => {
      if (connection) void callSessions(connection.app.signIn())
    },
    signOut: () => {
      if (connection) void callSessions(connection.app.signOut())
    },
    retry: (id: string) => {
      if (connection) void callSessions(connection.app.retryComputer({ id }))
    },
  }
}
