import { useEffect, useReducer } from "react"
import { useSessionsConnection } from "../server/useSessionsConnection"
import type { FleetView } from "./FleetView"

/** The fleet behind the connection, re-rendering as it changes; null without one. */
export function useFleetView(): FleetView | null {
  const fleet = useSessionsConnection()?.fleet ?? null
  const [, rerender] = useReducer((count: number) => count + 1, 0)

  useEffect(() => fleet?.subscribe(rerender), [fleet])

  return fleet
}
