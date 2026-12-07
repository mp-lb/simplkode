import type { MachineStats } from "@mp-lb/simplkode-app"
import { useMemo } from "react"
import { useLiveStream } from "../server/useLiveStream"
import { useSessionsConnection } from "../server/useSessionsConnection"

/** This machine's CPU, memory and chat storage, live; null until the first reading. */
export function useMachineStats(): MachineStats | null {
  const connection = useSessionsConnection()

  const stream = useMemo(
    () => (connection ? connection.app.machineStats() : null),
    [connection]
  )

  return useLiveStream<MachineStats, MachineStats | null>(
    stream,
    null,
    (_, next) => next,
    { resetOnStart: false }
  )
}
