import type { RepoContent, RepoId } from "@mp-lb/simplcode-app"
import { useMemo } from "react"
import { type CallResult, callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"

const notConnected: CallResult<void> = {
  ok: false,
  message: "The local server isn't connected yet. Try again.",
}

/** Adds, updates and deletes repos on the local server; the server gives new repos their ids. */
export function useRepoActions() {
  const connection = useSessionsConnection()

  return useMemo(
    () => ({
      create: (content: RepoContent) =>
        connection
          ? callSessions(connection.app.createRepo({ content }))
          : Promise.resolve(notConnected),
      update: (id: RepoId, content: RepoContent) =>
        connection
          ? callSessions(connection.app.updateRepo({ id, content }))
          : Promise.resolve(notConnected),
      remove: (id: RepoId) =>
        connection
          ? callSessions(connection.app.deleteRepo({ id }))
          : Promise.resolve(notConnected),
      flushConfig: (id: RepoId) =>
        connection
          ? callSessions(connection.app.flushRepoConfig({ id }))
          : Promise.resolve(notConnected),
    }),
    [connection]
  )
}
