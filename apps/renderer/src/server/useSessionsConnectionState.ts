import { useContext } from "react"
import { sessionsConnectionStateContext } from "./sessionsConnectionStateContext"

/** The sessions connection, any startup error, and a retry action. */
export function useSessionsConnectionState() {
  return useContext(sessionsConnectionStateContext)
}
