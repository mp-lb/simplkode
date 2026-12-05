import { createContext } from "react"
import type { SessionsConnectionState } from "./SessionsConnectionState"

const initial: SessionsConnectionState = {
  connection: null,
  error: null,
  retry: () => {},
}

/** Startup state for the window's sessions connection. */
export const sessionsConnectionStateContext =
  createContext<SessionsConnectionState>(initial)
