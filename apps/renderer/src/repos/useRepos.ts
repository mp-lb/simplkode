import type { Repo } from "@mp-lb/simplcode-app"
import { useMemo } from "react"
import { useLiveStream } from "../server/useLiveStream"
import { useSessionsConnection } from "../server/useSessionsConnection"

const none: ReadonlyArray<Repo> = []

/** Every repo the user has added, sorted by slug. */
export function useRepos(): ReadonlyArray<Repo> {
  const connection = useSessionsConnection()

  const stream = useMemo(
    () => (connection ? connection.app.repos() : null),
    [connection]
  )

  return useLiveStream<ReadonlyArray<Repo>, ReadonlyArray<Repo>>(
    stream,
    none,
    (_, repos) => [...repos].sort((a, b) => a.slug.localeCompare(b.slug))
  )
}
