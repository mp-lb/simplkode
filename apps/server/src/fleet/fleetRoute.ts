import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import {
  HttpRouter,
  HttpServerRequest,
  HttpServerRespondable,
  HttpServerResponse,
} from "effect/http";
import * as Option from "effect/Option";
import * as Queue from "effect/Queue";
import * as Socket from "effect/socket/Socket";
import * as EnvironmentAuth from "../auth/EnvironmentAuth.ts";
import { toEnvironmentAuthError } from "../auth/http.ts";
import { requestUrl } from "../requestUrl.ts";
import { Fleet } from "./Fleet.ts";

/** Where the window reaches another computer: `/fleet/<computer id>/<path>`. */
export const FLEET_ROUTE_PREFIX = "/fleet";

const decoder = new TextDecoder();

/**
 * `GET /fleet/<id>/<path>`: a WebSocket to `/<path>` on another computer in
 * the fleet, for the window, which signs in as it does for `/sessions`.
 * This server reaches the computer through the relay, encrypted with its
 * own keys, so they never leave it. A computer that isn't online is
 * refused (closed with 4503) instead of waited for: the window opens its
 * sockets once the fleet's state says it's online.
 */
export const fleetRoute = Layer.unwrap(
  Effect.gen(function* () {
    const fleet = yield* Fleet;
    return HttpRouter.add(
      "GET",
      `${FLEET_ROUTE_PREFIX}/*`,
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest;
        const auth = yield* EnvironmentAuth.EnvironmentAuth;
        yield* toEnvironmentAuthError(
          auth.authenticateWebSocketUpgrade(request),
        );
        const url = requestUrl(request);
        if (Option.isNone(url))
          return HttpServerResponse.text("Bad Request", { status: 400 });
        const rest = url.value.pathname.slice(`${FLEET_ROUTE_PREFIX}/`.length);
        const slash = rest.indexOf("/");
        if (slash <= 0)
          return HttpServerResponse.text("Not Found", { status: 404 });
        const computer = decodeURIComponent(rest.slice(0, slash));
        const path = rest.slice(slash);

        const socket = yield* Effect.orDie(request.upgrade);
        yield* Effect.scoped(
          Effect.gen(function* () {
            const writer = yield* socket.writer;
            const outgoing = yield* Queue.unbounded<
              string | Socket.CloseEvent
            >();
            const remote = fleet.open(computer, path, {
              onMessage: (data) => Queue.offerUnsafe(outgoing, data),
              onClose: (reason) =>
                Queue.offerUnsafe(
                  outgoing,
                  new Socket.CloseEvent(1000, reason ?? "Closed"),
                ),
            });
            if (!remote) {
              yield* writer.write(
                new Socket.CloseEvent(4503, "Computer not online"),
              );
              return;
            }
            yield* Effect.addFinalizer(() => Effect.sync(remote.close));

            // To the window, until the computer's side closes.
            const sending = yield* Effect.gen(function* () {
              while (true) {
                const next = yield* Queue.take(outgoing);
                yield* writer.write(next);
                if (Socket.isCloseEvent(next)) return;
              }
            }).pipe(Effect.ignore, Effect.forkScoped);

            // From the window, until it closes.
            const receiving = yield* Effect.gen(function* () {
              const reader = yield* socket.reader;
              while (true) {
                const chunks = yield* reader.pull;
                for (const chunk of chunks)
                  remote.send(
                    typeof chunk === "string" ? chunk : decoder.decode(chunk),
                  );
              }
            }).pipe(Effect.scoped, Effect.ignore, Effect.forkScoped);

            yield* Effect.raceFirst(Fiber.join(sending), Fiber.join(receiving));
          }),
        );
        return HttpServerResponse.empty();
      }).pipe(
        Effect.catchTags({
          EnvironmentAuthInvalidError: HttpServerRespondable.toResponse,
          EnvironmentInternalError: HttpServerRespondable.toResponse,
        }),
      ),
    );
  }),
);
