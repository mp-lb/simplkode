import type { SessionsConnection } from "./SessionsConnection"

/** The connection to the server, any startup error, and a way to try again. */
export type SessionsConnectionState = {
  readonly connection: SessionsConnection | null
  readonly error: string | null
  readonly retry: () => void
}
