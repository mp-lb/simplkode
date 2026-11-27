// Stub for T3 Code's apps/server/src/cloud/traceRelayRequest.ts.
// Simplcode has no T3 Connect relay to trace requests for, so every wrapper
// passes its effect through unchanged. Grow this only as ported code needs
// more of the upstream interface.
import type * as Effect from "effect/Effect";
import type { HttpServerRequest } from "effect/http";

export const traceRelayRequest = <A, E, R>(effect: Effect.Effect<A, E, R>): Effect.Effect<A, E, R> =>
  effect;

export const traceAuthenticatedRelayRequest = <A, E, R>(
  effect: Effect.Effect<A, E, R>,
  _authentication: { readonly startTime: bigint; readonly endTime: bigint },
): Effect.Effect<A, E, R | HttpServerRequest.HttpServerRequest> => effect;

export const traceLocalHandlerWork = <A, E, R>(
  effect: Effect.Effect<A, E, R>,
): Effect.Effect<A, E, R> => effect;
