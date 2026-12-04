import type { SessionLabels } from "@mp-lb/simplcode-app"
import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useMemo } from "react"
import { sortTags } from "../../ordering/sortTags"
import { useLiveStream } from "../../server/useLiveStream"
import { useSessionsConnection } from "../../server/useSessionsConnection"

const none: ReadonlyMap<SessionId, SessionLabels> = new Map()

/**
 * The app's labels (snoozes, archived) by session, each with its tags in
 * order. Unlabelled sessions are missing.
 */
export function useSessionLabels(): ReadonlyMap<SessionId, SessionLabels> {
  const connection = useSessionsConnection()

  const stream = useMemo(
    () => (connection ? connection.app.labels() : null),
    [connection]
  )

  return useLiveStream<
    ReadonlyArray<SessionLabels>,
    ReadonlyMap<SessionId, SessionLabels>
  >(
    stream,
    none,
    (_, labels) =>
      new Map(labels.map((l) => [l.id, { ...l, tags: sortTags(l.tags) }]))
  )
}
