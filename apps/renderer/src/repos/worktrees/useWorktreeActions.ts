import type { RepoId } from "@mp-lb/simplcode-app"
import { useMemo } from "react"
import type { CallResult } from "../../server/CallResult"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"

const notConnected = Promise.resolve<CallResult<never>>({
  ok: false,
  message: "The local server isn't connected yet. Try again.",
})

/** Creates, removes and opens one repo's worktrees on the local server. */
export function useWorktreeActions(repoId: RepoId) {
  const connection = useSessionsConnection()

  return useMemo(
    () => ({
      create: (name: string) =>
        connection
          ? callSessions(connection.app.createWorktree({ repoId, name }))
          : notConnected,
      remove: (path: string, force: boolean) =>
        connection
          ? callSessions(connection.app.removeWorktree({ repoId, path, force }))
          : notConnected,
      open: (path: string) =>
        connection
          ? callSessions(connection.app.openWorktree({ repoId, path }))
          : notConnected,
    }),
    [connection, repoId]
  )
}
