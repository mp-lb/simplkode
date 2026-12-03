import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as RpcClient from "effect/rpc/RpcClient";
import * as RpcSerialization from "effect/rpc/RpcSerialization";
import * as Socket from "effect/socket/Socket";
import { SessionsRpcs } from "../rpc/SessionsRpcs.ts";

/**
 * A typed client for the sessions interface over a WebSocket. It reconnects
 * on its own, reading `url` again each time, and closes with its scope.
 * `webSocket` dials another way, such as through the remote-control bridge;
 * by default it's the global WebSocket.
 */
export const makeSessionsClient = (
  url: Effect.Effect<string>,
  options: { readonly webSocket?: (url: string) => WebSocket } = {},
) =>
  Effect.gen(function* () {
    // Built in the caller's scope, so the socket outlives this effect.
    const protocol = yield* Layer.build(
      RpcClient.layerProtocolSocket({ retryTransientErrors: true }).pipe(
        Layer.provide(
          Layer.mergeAll(
            Socket.layerWebSocket(url).pipe(
              Layer.provide(
                options.webSocket
                  ? Layer.succeed(Socket.WebSocketConstructor)(
                      options.webSocket,
                    )
                  : Socket.layerWebSocketConstructorGlobal,
              ),
            ),
            RpcSerialization.layerJson,
          ),
        ),
      ),
    );

    return yield* RpcClient.make(SessionsRpcs).pipe(Effect.provide(protocol));
  });

export type SessionsClient = Effect.Success<
  ReturnType<typeof makeSessionsClient>
>;
