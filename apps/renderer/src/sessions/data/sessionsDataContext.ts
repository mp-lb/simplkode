import { createContext } from "react"
import type { SessionsData } from "./SessionsData"

const initial: SessionsData = {
  sessions: null,
  labels: null,
  repos: null,
  locks: null,
}

/** Shared live sessions, labels, repos and locks snapshots. */
export const sessionsDataContext = createContext<SessionsData>(initial)
