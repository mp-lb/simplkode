import type { RepoContent } from "@mp-lb/simplcode-app"
import { useMemo } from "react"
import { type CallResult, callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"

const notConnected: CallResult<void> = {
  ok: false,
  message: "The local server isn't connected yet. Try again.",
}

/** Saves and deletes repos on the local server. */
export function useRepoActions() {
  const connection = useSessionsConnection()

  return useMemo(
    () => ({
      save: (id: string, content: RepoContent) =>
        connection
          ? callSessions(connection.app.saveRepo({ id, content }))
          : Promise.resolve(notConnected),
      remove: (id: string) =>
        connection
          ? callSessions(connection.app.deleteRepo({ id }))
          : Promise.resolve(notConnected),
    }),
    [connection]
  )
}
