import * as NodeHttpServerRequest from "@effect/platform-node/NodeHttpServerRequest";
import * as Effect from "effect/Effect";
import { HttpServerRequest, HttpServerRespondable } from "effect/http";
import { RpcSerialization, RpcServer } from "effect/rpc";
import type * as Scope from "effect/Scope";
import * as EnvironmentAuth from "./auth/EnvironmentAuth.ts";
import { toEnvironmentAuthError } from "./auth/http.ts";

/**
 * How the RPC servers on these sockets run. Streams don't wait for the
 * client to acknowledge each chunk before sending the next: a phone's
 * acknowledgements cross the relay, so waiting cost a round trip per chunk
 * (seconds to open a chat). The socket buffers instead.
 */
export const rpcServerOptions = {
  disableTracing: true,
  disableClientAcks: true,
} as const;

/**
 * Answers a WebSocket upgrade with an RPC server. Clients sign in with an RPC
 * WebSocket ticket in the `wsTicket` query parameter; `serve` then runs the
 * RPC group on the connection's protocol until it closes.
 */
export const rpcSocket = <R>(
  name: string,
  serve: (
    protocol: RpcServer.Protocol["Service"],
  ) => Effect.Effect<unknown, never, R | Scope.Scope>,
) =>
  Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest;
    const serverAuth = yield* EnvironmentAuth.EnvironmentAuth;
    const session = yield* toEnvironmentAuthError(
      serverAuth.authenticateWebSocketUpgrade(request),
    );
    // Desktop sessions connect without socket compression.
    if (session.subject === EnvironmentAuth.DESKTOP_BOOTSTRAP_SUBJECT) {
      delete NodeHttpServerRequest.toIncomingMessage(request).headers[
        "sec-websocket-extensions"
      ];
    }
    const { protocol, httpEffect } =
      yield* RpcServer.makeProtocolWithHttpEffectWebsocket;
    yield* serve(protocol).pipe(
      Effect.tapCause((cause) =>
        Effect.logError(`${name} RPC server failed`, cause),
      ),
      Effect.forkScoped,
    );
    return yield* httpEffect;
  }).pipe(
    Effect.provide(RpcSerialization.layerJson),
    Effect.tapCause((cause) =>
      Effect.logError(`${name} connection failed`, cause),
    ),
    Effect.catchTags({
      EnvironmentAuthInvalidError: HttpServerRespondable.toResponse,
      EnvironmentInternalError: HttpServerRespondable.toResponse,
    }),
  );
