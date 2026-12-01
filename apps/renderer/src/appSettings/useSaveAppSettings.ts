import type { AppSettings } from "@mp-lb/simplcode-app"
import { useCallback } from "react"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"

/** Replaces the app's server-side settings. */
export function useSaveAppSettings() {
  const connection = useSessionsConnection()

  return useCallback(
    (settings: AppSettings) => {
      if (connection)
        void callSessions(connection.app.saveSettings({ settings }))
    },
    [connection]
  )
}
