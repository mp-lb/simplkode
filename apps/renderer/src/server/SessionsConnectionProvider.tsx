import { type ReactNode, useEffect, useState } from "react"
import type { SessionsConnection } from "./SessionsConnection"
import { sessionsConnectionContext } from "./sessionsConnectionContext"

let connecting: Promise<SessionsConnection> | null = null

/**
 * Connects to the server once, with `connect` (the window's own sockets, or
 * the phone's through remote control), and shares the connection below.
 */
export function SessionsConnectionProvider({
  connect,
  children,
}: {
  connect: () => Promise<SessionsConnection>
  children: ReactNode
}) {
  const [connection, setConnection] = useState<SessionsConnection | null>(null)

  useEffect(() => {
    connecting ??= connect()
    void connecting.then(setConnection, (error: unknown) =>
      console.error("Couldn't connect to the server", error)
    )
  }, [connect])

  return (
    <sessionsConnectionContext.Provider value={connection}>
      {children}
    </sessionsConnectionContext.Provider>
  )
}
