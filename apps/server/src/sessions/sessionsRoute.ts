import { SessionsRpcs } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import { HttpRouter } from "effect/http";
import * as Layer from "effect/Layer";
import { RpcServer } from "effect/rpc";
import { rpcServerOptions, rpcSocket } from "../rpcSocket.ts";
import { makeEngine } from "./engine/makeEngine.ts";
import { makeUploads } from "./makeUploads.ts";
import { sessionsHandlers } from "./sessionsHandlers.ts";
import { TokenUsageService } from "./usage/TokenUsageService.ts";

/**
 * `GET /sessions`: the sessions interface over a WebSocket. Clients sign in
 * with an RPC WebSocket ticket in the `wsTicket` query parameter.
 */
export const sessionsRoute = Layer.unwrap(
  Effect.gen(function* () {
    const engine = yield* makeEngine;
    const uploads = yield* makeUploads;
    const tokenUsage = yield* TokenUsageService;
    const handlers = SessionsRpcs.toLayer(
      Effect.succeed(sessionsHandlers({ engine, uploads }, tokenUsage)),
    );

    return HttpRouter.add(
      "GET",
      "/sessions",
      rpcSocket("Sessions", (protocol) =>
        RpcServer.make(SessionsRpcs, rpcServerOptions).pipe(
          Effect.provideService(RpcServer.Protocol, protocol),
          Effect.provide(handlers),
        ),
      ),
    );
  }),
);
