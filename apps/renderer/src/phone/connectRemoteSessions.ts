import { makeAppClient } from "@mp-lb/simplcode-app"
import {
  type openStreams,
  remoteWebSocketConstructor,
} from "@mp-lb/simplcode-remote-protocol"
import { makeSessionsClient } from "@mp-lb/simplcode-sessions"
import * as Effect from "effect/Effect"
import * as Scope from "effect/Scope"
import type { SessionsConnection } from "../server/SessionsConnection"

/**
 * The sessions and app clients the window uses, over streams to the bridge
 * instead of sockets to the server. They live as long as the page and retry
 * on their own while the computer is away.
 */
export async function connectRemoteSessions(
  streams: ReturnType<typeof openStreams>,
  connected: () => Promise<boolean>
): Promise<SessionsConnection> {
  const scope = Effect.runSync(Scope.make())
  const webSocket = remoteWebSocketConstructor(streams, connected)

  const [client, app] = await Effect.runPromise(
    Effect.all([
      makeSessionsClient(Effect.succeed("remote:/sessions"), { webSocket }),
      makeAppClient(Effect.succeed("remote:/app"), { webSocket }),
    ]).pipe(Scope.provide(scope))
  )

  return { client, app, httpBaseUrl: null }
}
