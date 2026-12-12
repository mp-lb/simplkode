import type { FleetState } from "@mp-lb/simplkode-app"
import { useMemo } from "react"
import { useLiveStream } from "../server/useLiveStream"
import { useSessionsConnection } from "../server/useSessionsConnection"

/**
 * This computer's place in the fleet (its account, its link to the relay,
 * the account's other computers and devices), kept current, or null until
 * it's read.
 */
export function useFleetState(): FleetState | null {
  const connection = useSessionsConnection()

  const stream = useMemo(
    () => (connection ? connection.app.fleet() : null),
    [connection]
  )

  return useLiveStream<FleetState, FleetState | null>(
    stream,
    null,
    (_, state) => state
  )
}
