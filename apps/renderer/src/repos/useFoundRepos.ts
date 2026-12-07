import type { FoundRepos, Repo } from "@mp-lb/simplkode-app"
import { useEffect, useState } from "react"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"

/**
 * What's in the repos folder that could be added, or null while it's
 * looked up. It's looked up again whenever `repos` or `folder` change, so
 * adding or deleting one updates it.
 */
export function useFoundRepos(
  repos: ReadonlyArray<Repo>,
  folder: string | null
): FoundRepos | null {
  const connection = useSessionsConnection()
  const [found, setFound] = useState<FoundRepos | null>(null)
  const key = repos.map((repo) => `${repo.id}:${repo.localPath}`).join("|")

  useEffect(() => {
    if (!connection || folder === null) return
    let current = true
    void callSessions(connection.app.findRepos()).then((result) => {
      if (current && result.ok) setFound(result.value)
    })

    return () => {
      current = false
    }
  }, [connection, key, folder])

  return found
}
