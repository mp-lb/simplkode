import type { Provider } from "@mp-lb/simplcode-sessions"
import { useMemo } from "react"
import { useLiveStream } from "../../server/useLiveStream"
import { useSessionsConnection } from "../../server/useSessionsConnection"

/** The providers on this machine; null until the server reports them. */
export function useProviders(): ReadonlyArray<Provider> | null {
  const connection = useSessionsConnection()

  const stream = useMemo(
    () => (connection ? connection.client.providers() : null),
    [connection]
  )

  return useLiveStream<ReadonlyArray<Provider>, ReadonlyArray<Provider> | null>(
    stream,
    null,
    (_, providers) => providers
  )
}
