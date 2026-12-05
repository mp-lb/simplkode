import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import type { SessionsConnection } from "./SessionsConnection"
import { sessionsConnectionContext } from "./sessionsConnectionContext"
import { sessionsConnectionStateContext } from "./sessionsConnectionStateContext"

const formatError = (error: unknown) =>
  error instanceof Error && error.message
    ? error.message
    : "The local server could not be reached."

/**
 * Connects to the server once, with `connect` (the window's own sockets, or
 * the phone's through remote control), and shares the connection below.
 * Surfaces startup failures so the caller can show an error and retry.
 */
export function SessionsConnectionProvider({
  connect,
  children,
}: {
  connect: () => Promise<SessionsConnection>
  children: ReactNode
}) {
  const [connection, setConnection] = useState<SessionsConnection | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  const latestConnect = useRef(connect)
  useLayoutEffect(() => {
    latestConnect.current = connect
  })

  // Kept in a ref so StrictMode's double effect shares the in-flight attempt,
  // while failures clear it so a retry starts fresh.
  const connecting = useRef<Promise<SessionsConnection> | null>(null)

  const retry = useCallback(() => {
    connecting.current = null
    setError(null)
    setConnection(null)
    setAttempt((current) => current + 1)
  }, [])

  useEffect(() => {
    let active = true
    connecting.current ??= latestConnect.current()

    void connecting.current.then(
      (next) => {
        if (!active) return
        setError(null)
        setConnection(next)
      },
      (cause: unknown) => {
        connecting.current = null
        console.error("Couldn't connect to the server", cause)
        if (active) setError(formatError(cause))
      }
    )

    return () => {
      active = false
    }
  }, [attempt])

  const value = useMemo(
    () => ({ connection, error, retry }),
    [connection, error, retry]
  )

  return (
    <sessionsConnectionStateContext.Provider value={value}>
      <sessionsConnectionContext.Provider value={connection}>
        {children}
      </sessionsConnectionContext.Provider>
    </sessionsConnectionStateContext.Provider>
  )
}
