import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as RpcClient from "effect/rpc/RpcClient";
import * as RpcSerialization from "effect/rpc/RpcSerialization";
import * as Socket from "effect/socket/Socket";
import { AppRpcs } from "./AppRpcs.ts";

/**
 * A typed client for the app's calls over a WebSocket. It reconnects on its
 * own, reading `url` again each time, and closes with its scope.
 */
export const makeAppClient = (url: Effect.Effect<string>) =>
  Effect.gen(function* () {
    const protocol = yield* Layer.build(
      RpcClient.layerProtocolSocket({ retryTransientErrors: true }).pipe(
        Layer.provide(
          Layer.mergeAll(
            Socket.layerWebSocket(url).pipe(
              Layer.provide(Socket.layerWebSocketConstructorGlobal),
            ),
            RpcSerialization.layerJson,
          ),
        ),
      ),
    );

    return yield* RpcClient.make(AppRpcs).pipe(Effect.provide(protocol));
  });

export type AppClient = Effect.Success<ReturnType<typeof makeAppClient>>;
