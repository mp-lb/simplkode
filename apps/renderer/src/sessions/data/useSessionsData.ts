import { useContext } from "react"
import { sessionsDataContext } from "./sessionsDataContext"

/** The shared live sessions, labels and repos snapshots (null until loaded). */
export function useSessionsData() {
  return useContext(sessionsDataContext)
}
