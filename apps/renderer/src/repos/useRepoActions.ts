import type { DataExport, RepoContent, RepoId } from "@mp-lb/simplkode-app"
import { useMemo } from "react"
import type { CallResult } from "../server/CallResult"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"

const notConnected: CallResult<never> = {
  ok: false,
  message: "The local server isn't connected yet. Try again.",
}

/**
 * Adds, updates, pins and deletes repos on the local server, writes their
 * config files and reads them again, inspects a folder before it's added,
 * and exports and imports the repo list. The server gives new repos their ids.
 */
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
      pin: (id: RepoId, pinned: boolean) =>
        connection
          ? callSessions(connection.app.pinRepo({ id, pinned }))
          : Promise.resolve(notConnected),
      refresh: () =>
        connection
          ? callSessions(connection.app.refreshRepos())
          : Promise.resolve(notConnected),
      inspectPath: (localPath: string) =>
        connection
          ? callSessions(connection.app.inspectRepoPath({ localPath }))
          : Promise.resolve(notConnected),
      flushConfig: (id: RepoId) =>
        connection
          ? callSessions(connection.app.flushRepoConfig({ id }))
          : Promise.resolve(notConnected),
      missing: () =>
        connection
          ? callSessions(connection.app.missingRepos())
          : Promise.resolve(notConnected),
      clone: (id: RepoId) =>
        connection
          ? callSessions(connection.app.cloneRepo({ id }))
          : Promise.resolve(notConnected),
      exportAll: () =>
        connection
          ? callSessions(connection.app.exportRepos())
          : Promise.resolve(notConnected),
      importAll: (
        data: DataExport,
        options: { prune: boolean; dryRun: boolean }
      ) =>
        connection
          ? callSessions(connection.app.importRepos({ data, ...options }))
          : Promise.resolve(notConnected),
    }),
    [connection]
  )
}
