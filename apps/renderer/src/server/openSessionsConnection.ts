import { makeAppClient } from "@mp-lb/simplcode-app"
import { makeSessionsClient } from "@mp-lb/simplcode-sessions"
import * as Effect from "effect/Effect"
import * as Scope from "effect/Scope"
import type { SessionsConnection } from "./SessionsConnection"

/**
 * Opens the sessions and app clients, which live as long as the page and
 * reconnect on their own.
 */
export async function openSessionsConnection(options: {
  /** The socket URL for a path, such as `/sessions`. */
  readonly socketUrl: (path: string) => Effect.Effect<string>
  readonly webSocket?: (url: string) => WebSocket
  readonly httpBaseUrl: string | null
}): Promise<SessionsConnection> {
  const scope = Effect.runSync(Scope.make())

  const clientOptions = options.webSocket
    ? { webSocket: options.webSocket }
    : {}

  const [client, app] = await Effect.runPromise(
    Effect.all(
      [
        makeSessionsClient(options.socketUrl("/sessions"), clientOptions),
        makeAppClient(options.socketUrl("/app"), clientOptions),
      ],
      { concurrency: "unbounded" }
    ).pipe(Scope.provide(scope))
  )

  return { client, app, httpBaseUrl: options.httpBaseUrl }
}
