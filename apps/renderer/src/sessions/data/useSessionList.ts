import type { Session } from "@mp-lb/simplcode-sessions"
import { useMemo } from "react"
import { useLiveStream } from "../../server/useLiveStream"
import { useSessionsConnection } from "../../server/useSessionsConnection"

/** Every session, most recently active first. */
export function useSessionList(): ReadonlyArray<Session> {
  const connection = useSessionsConnection()

  const stream = useMemo(
    () => (connection ? connection.client.list() : null),
    [connection]
  )

  return useLiveStream<ReadonlyArray<Session>, ReadonlyArray<Session>>(
    stream,
    [],
    (_, sessions) => sessions
  )
}
