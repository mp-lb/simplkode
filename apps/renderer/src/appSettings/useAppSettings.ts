import type { AppSettings } from "@mp-lb/simplcode-app"
import { useMemo } from "react"
import { useLiveStream } from "../server/useLiveStream"
import { useSessionsConnection } from "../server/useSessionsConnection"

/** The app's server-side settings, or null until they've arrived. */
export function useAppSettings(): AppSettings | null {
  const connection = useSessionsConnection()

  const stream = useMemo(
    () => (connection ? connection.app.settings() : null),
    [connection]
  )

  return useLiveStream<AppSettings, AppSettings | null>(
    stream,
    null,
    (_, settings) => settings
  )
}
