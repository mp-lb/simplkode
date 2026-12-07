import { sessionsSocketUrl } from "@mp-lb/simplcode-sessions"
import * as Effect from "effect/Effect"
import type { DesktopBridge } from "../DesktopBridge"
import { openSessionsConnection } from "./openSessionsConnection"
import type { SessionsConnection } from "./SessionsConnection"

/** Connects to the server for the window's lifetime; it reconnects on its own. */
export function connectSessions(
  server: DesktopBridge["server"]
): Promise<SessionsConnection> {
  return openSessionsConnection({
    socketUrl: (path) =>
      sessionsSocketUrl({
        httpBaseUrl: server.httpBaseUrl,
        bearerToken: Effect.promise(() => server.bearerToken()),
        path,
      }),
    httpBaseUrl: server.httpBaseUrl,
  })
}
