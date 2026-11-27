import { createContext } from "react"
import type { SessionsConnection } from "./SessionsConnection"

/** The window's sessions connection; null until it's ready. */
export const sessionsConnectionContext =
  createContext<SessionsConnection | null>(null)
