import { useContext } from "react"
import { sessionsConnectionContext } from "./sessionsConnectionContext"

/** The sessions connection, or null while it's connecting. */
export function useSessionsConnection() {
  return useContext(sessionsConnectionContext)
}
