import type { Integration } from "@mp-lb/simplcode-app"
import { useMemo } from "react"
import { useLiveStream } from "../server/useLiveStream"
import { useSessionsConnection } from "../server/useSessionsConnection"

const none: ReadonlyArray<Integration> = []

/** Every integration and how it stands, live; empty until the server answers. */
export function useIntegrations(): ReadonlyArray<Integration> {
  const connection = useSessionsConnection()

  const stream = useMemo(
    () => (connection ? connection.app.integrations() : null),
    [connection]
  )

  return useLiveStream<ReadonlyArray<Integration>, ReadonlyArray<Integration>>(
    stream,
    none,
    (_, integrations) => integrations
  )
}
