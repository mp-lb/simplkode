import { createContext } from "react"
import type { SessionsData } from "./SessionsData"

const initial: SessionsData = {
  sessions: null,
  labels: null,
  repos: null,
}

/** Shared live sessions, labels and repos snapshots. */
export const sessionsDataContext = createContext<SessionsData>(initial)
