import * as NodeHttpServerRequest from "@effect/platform-node/NodeHttpServerRequest";
import type { ChatAttachment } from "@mp-lb/simplcode-contracts";
import { SessionsRpcs } from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import {
  HttpRouter,
  HttpServerRequest,
  HttpServerRespondable,
} from "effect/http";
import * as Layer from "effect/Layer";
import { RpcSerialization, RpcServer } from "effect/rpc";
import * as EnvironmentAuth from "../auth/EnvironmentAuth.ts";
import { toEnvironmentAuthError } from "../auth/http.ts";
import { makeEngine } from "./engine/makeEngine.ts";
import { sessionsHandlers } from "./sessionsHandlers.ts";

/**
 * `GET /sessions`: the sessions interface over a WebSocket. Clients sign in
 * with an RPC WebSocket ticket in the `wsTicket` query parameter.
 */
export const sessionsRoute = Layer.unwrap(
  Effect.gen(function* () {
    const engine = yield* makeEngine;
    const uploads = new Map<string, ChatAttachment>();

    return HttpRouter.add(
      "GET",
      "/sessions",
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
        yield* RpcServer.make(SessionsRpcs, { disableTracing: true }).pipe(
          Effect.provideService(RpcServer.Protocol, protocol),
          Effect.provide(
            SessionsRpcs.toLayer(
              Effect.succeed(sessionsHandlers({ engine, uploads })),
            ),
          ),
          Effect.tapCause((cause) =>
            Effect.logError("Sessions RPC server failed", cause),
          ),
          Effect.forkScoped,
        );
        return yield* httpEffect;
      }).pipe(
        Effect.provide(RpcSerialization.layerJson),
        Effect.tapCause((cause) =>
          Effect.logError("Sessions connection failed", cause),
        ),
        Effect.catchTags({
          EnvironmentAuthInvalidError: HttpServerRespondable.toResponse,
          EnvironmentInternalError: HttpServerRespondable.toResponse,
        }),
      ),
    );
  }),
);
