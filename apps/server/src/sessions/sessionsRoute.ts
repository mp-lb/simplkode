import type { ChatAttachment } from "@mp-lb/simplcode-contracts";
import { SessionsRpcs } from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import { HttpRouter } from "effect/http";
import * as Layer from "effect/Layer";
import { RpcServer } from "effect/rpc";
import { rpcSocket } from "../rpcSocket.ts";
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
    const handlers = SessionsRpcs.toLayer(
      Effect.succeed(sessionsHandlers({ engine, uploads })),
    );

    return HttpRouter.add(
      "GET",
      "/sessions",
      rpcSocket("Sessions", (protocol) =>
        RpcServer.make(SessionsRpcs, { disableTracing: true }).pipe(
          Effect.provideService(RpcServer.Protocol, protocol),
          Effect.provide(handlers),
        ),
      ),
    );
  }),
);
