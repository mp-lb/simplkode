import {
  type openStreams,
  remoteWebSocketConstructor,
} from "@mp-lb/simplkode-remote-protocol"
import * as Effect from "effect/Effect"
import { openSessionsConnection } from "../server/openSessionsConnection"
import type { SessionsConnection } from "../server/SessionsConnection"

/**
 * The sessions and app clients the window uses, over streams to the bridge
 * instead of sockets to the server. They live as long as the page and retry
 * on their own while the computer is away.
 */
export function connectRemoteSessions(
  streams: ReturnType<typeof openStreams>,
  connected: () => Promise<boolean>
): Promise<SessionsConnection> {
  return openSessionsConnection({
    socketUrl: (path) => Effect.succeed(`remote:${path}`),
    webSocket: remoteWebSocketConstructor(streams, connected),
    httpBaseUrl: null,
  })
}
