import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as RpcClient from "effect/rpc/RpcClient";
import * as RpcSerialization from "effect/rpc/RpcSerialization";
import * as Socket from "effect/socket/Socket";
import { AppRpcs } from "./AppRpcs.ts";
import { withRetries } from "./withRetries.ts";

/**
 * A typed client for the app's calls over a WebSocket. It reconnects on its
 * own, reading `url` again each time, and closes with its scope.
 * `webSocket` dials another way, such as through the remote-control bridge;
 * by default it's the global WebSocket. Calls that set something are
 * retried while lost on the way (`withRetries`).
 */
export const makeAppClient = (
  url: Effect.Effect<string>,
  options: { readonly webSocket?: (url: string) => WebSocket } = {},
) =>
  Effect.gen(function* () {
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

    return withRetries(
      yield* RpcClient.make(AppRpcs).pipe(Effect.provide(protocol)),
    );
  });

export type AppClient = Effect.Success<ReturnType<typeof makeAppClient>>;
