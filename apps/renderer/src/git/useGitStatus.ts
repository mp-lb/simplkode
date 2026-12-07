import type { GitRepoStatus, GitTarget } from "@mp-lb/simplkode-app"
import { useCallback, useEffect, useState } from "react"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"

/** The status of a target's repos, read when it's first shown and on `refresh`. */
export function useGitStatus(target: GitTarget) {
  const connection = useSessionsConnection()

  const [statuses, setStatuses] = useState<ReadonlyArray<GitRepoStatus> | null>(
    null
  )

  const [error, setError] = useState<string | null>(null)
  const key = JSON.stringify(target)

  const refresh = useCallback(async () => {
    if (!connection) return

    const result = await callSessions(
      connection.app.gitStatus({ target: JSON.parse(key) as GitTarget })
    )

    if (result.ok) {
      setStatuses(result.value)
      setError(null)
    } else setError(result.message)
  }, [connection, key])

  useEffect(() => {
    // Reads the status from the server: setting state once it answers.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
  }, [refresh])

  return { statuses, error, refresh }
}
