import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"

/**
 * Signing in and out of the fleet, trying a computer again, removing a
 * device and dismissing the new-device notice.
 */
export function useFleetCalls() {
  const connection = useSessionsConnection()

  return {
    signIn: () => {
      if (connection) void callSessions(connection.app.signIn({}))
    },
    signOut: () => {
      if (connection) void callSessions(connection.app.signOut())
    },
    retry: (id: string) => {
      if (connection) void callSessions(connection.app.retryComputer({ id }))
    },
    remove: (id: string) => {
      if (connection) void callSessions(connection.app.removeDevice({ id }))
    },
    acknowledgeNewDevices: () => {
      if (connection) void callSessions(connection.app.acknowledgeNewDevices())
    },
  }
}
