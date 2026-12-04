import type { Repo } from "@mp-lb/simplcode-app"
import { useMemo } from "react"
import { sortRepos } from "../ordering/sortRepos"
import { sortTags } from "../ordering/sortTags"
import { useLiveStream } from "../server/useLiveStream"
import { useSessionsConnection } from "../server/useSessionsConnection"

const none: ReadonlyArray<Repo> = []

/** Every repo the user has added, sorted by slug, each with its tags in order. */
export function useRepos(): ReadonlyArray<Repo> {
  const connection = useSessionsConnection()

  const stream = useMemo(
    () => (connection ? connection.app.repos() : null),
    [connection]
  )

  return useLiveStream<ReadonlyArray<Repo>, ReadonlyArray<Repo>>(
    stream,
    none,
    (_, repos) =>
      sortRepos(repos.map((repo) => ({ ...repo, tags: sortTags(repo.tags) })))
  )
}
