import {
  makeSessionsClient,
  sessionsSocketUrl,
} from "@mp-lb/simplcode-sessions"
import * as Effect from "effect/Effect"
import * as Scope from "effect/Scope"
import type { DesktopBridge } from "../DesktopBridge"
import type { SessionsConnection } from "./SessionsConnection"

/** Connects to the server for the window's lifetime; it reconnects on its own. */
export async function connectSessions(
  server: DesktopBridge["server"]
): Promise<SessionsConnection> {
  const scope = Effect.runSync(Scope.make())

  const url = sessionsSocketUrl({
    httpBaseUrl: server.httpBaseUrl,
    bearerToken: Effect.promise(() => server.bearerToken()),
  })

  const client = await Effect.runPromise(
    makeSessionsClient(url).pipe(Scope.provide(scope))
  )

  return { client, httpBaseUrl: server.httpBaseUrl }
}
