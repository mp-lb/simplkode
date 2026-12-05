import type { RepoConfigStatus, RepoId } from "@mp-lb/simplcode-app"
import { useCallback, useEffect, useState } from "react"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"

type LoadedConfig = {
  readonly repoId: RepoId
  readonly status: RepoConfigStatus
}

/**
 * Reads a repo's `<repo>/.simplcode/config.yaml` off disk when editing it,
 * and again on `refresh`. Null while loading, disconnected or adding a new repo.
 */
export function useRepoConfig(repoId: RepoId | null) {
  const connection = useSessionsConnection()
  const [loaded, setLoaded] = useState<LoadedConfig | null>(null)
  const [tick, setTick] = useState(0)

  const refresh = useCallback(() => {
    setTick((current) => current + 1)
  }, [])

  useEffect(() => {
    if (!connection || !repoId) return

    let cancelled = false
    void callSessions(connection.app.repoConfig({ id: repoId })).then(
      (result) => {
        if (!cancelled) {
          setLoaded(result.ok ? { repoId, status: result.value } : null)
        }
      }
    )

    return () => {
      cancelled = true
    }
  }, [connection, repoId, tick])

  const status =
    connection && repoId && loaded?.repoId === repoId ? loaded.status : null

  return { status, refresh }
}
