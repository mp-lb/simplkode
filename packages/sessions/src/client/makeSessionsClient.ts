import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as RpcClient from "effect/rpc/RpcClient";
import type { RpcClientError } from "effect/rpc/RpcClientError";
import * as RpcSerialization from "effect/rpc/RpcSerialization";
import * as Socket from "effect/socket/Socket";
import { SessionsRpcs } from "../rpc/SessionsRpcs.ts";
import { withCommandIds } from "./withCommandIds.ts";

/**
 * A typed client for the sessions interface over a WebSocket. It reconnects
 * on its own, reading `url` again each time, and closes with its scope.
 * `webSocket` dials another way, such as through the remote-control bridge;
 * by default it's the global WebSocket. Calls that change something carry
 * client-made ids and are retried while lost on the way (`withCommandIds`).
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

    return withCommandIds(
      yield* RpcClient.make(SessionsRpcs).pipe(Effect.provide(protocol)),
    );
  });

/** A sessions client: every call of the sessions interface. */
export type SessionsClient = RpcClient.FromGroup<
  typeof SessionsRpcs,
  RpcClientError
>;
