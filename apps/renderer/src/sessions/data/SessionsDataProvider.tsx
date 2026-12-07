import type { ResolvedRepo, SessionLabels } from "@mp-lb/simplcode-app"
import type { Session, SessionId } from "@mp-lb/simplcode-sessions"
import { type ReactNode, useMemo } from "react"
import { sortRepos } from "../../ordering/sortRepos"
import { sortTags } from "../../ordering/sortTags"
import { useLiveStream } from "../../server/useLiveStream"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { sessionsDataContext } from "./sessionsDataContext"

const snapshot = { resetOnStart: false } as const

/**
 * Subscribes once to the sessions, labels and repos streams and shares their
 * snapshots below, so every consumer reads the same live data without opening
 * duplicate streams and startup can wait for the first snapshots.
 */
export function SessionsDataProvider({ children }: { children: ReactNode }) {
  const connection = useSessionsConnection()

  const listStream = useMemo(
    () => (connection ? connection.client.list() : null),
    [connection]
  )

  const labelsStream = useMemo(
    () => (connection ? connection.app.labels() : null),
    [connection]
  )

  const reposStream = useMemo(
    () => (connection ? connection.app.repos() : null),
    [connection]
  )

  const sessions = useLiveStream<
    ReadonlyArray<Session>,
    ReadonlyArray<Session> | null
  >(listStream, null, (_, next) => next, snapshot)

  const labels = useLiveStream<
    ReadonlyArray<SessionLabels>,
    ReadonlyMap<SessionId, SessionLabels> | null
  >(
    labelsStream,
    null,
    (_, next) =>
      new Map(next.map((l) => [l.id, { ...l, tags: sortTags(l.tags) }])),
    snapshot
  )

  const repos = useLiveStream<
    ReadonlyArray<ResolvedRepo>,
    ReadonlyArray<ResolvedRepo> | null
  >(
    reposStream,
    null,
    (_, next) =>
      sortRepos(next.map((repo) => ({ ...repo, tags: sortTags(repo.tags) }))),
    snapshot
  )

  const value = useMemo(
    () => ({ sessions, labels, repos }),
    [sessions, labels, repos]
  )

  return (
    <sessionsDataContext.Provider value={value}>
      {children}
    </sessionsDataContext.Provider>
  )
}
