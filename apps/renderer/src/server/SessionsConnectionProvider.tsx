import { type ReactNode, useEffect, useState } from "react"
import type { DesktopBridge } from "../DesktopBridge"
import type { SessionsConnection } from "./SessionsConnection"
import { connectSessions } from "./connectSessions"
import { sessionsConnectionContext } from "./sessionsConnectionContext"

let connecting: Promise<SessionsConnection> | null = null

/** Connects to the local server once and shares the connection below. */
export function SessionsConnectionProvider({
  server,
  children,
}: {
  server: DesktopBridge["server"]
  children: ReactNode
}) {
  const [connection, setConnection] = useState<SessionsConnection | null>(null)

  useEffect(() => {
    connecting ??= connectSessions(server)
    void connecting.then(setConnection, (error: unknown) =>
      console.error("Couldn't connect to the local server", error)
    )
  }, [server])

  return (
    <sessionsConnectionContext.Provider value={connection}>
      {children}
    </sessionsConnectionContext.Provider>
  )
}
