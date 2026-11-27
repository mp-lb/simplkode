// Stub for T3 Code's apps/server/src/environment/DirectEndpoints.ts.
// Simplcode's server listens on loopback only, so it advertises no direct
// network endpoints. Grow this only as ported code needs more of the
// upstream interface.
import type { ServerDirectEndpoint } from "@mp-lb/simplcode-contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

export class DirectEndpoints extends Context.Service<
  DirectEndpoints,
  {
    readonly resolveAvailable: () => Effect.Effect<ReadonlyArray<ServerDirectEndpoint>>;
    readonly resolve: () => Effect.Effect<ReadonlyArray<ServerDirectEndpoint>>;
  }
>()("t3/environment/DirectEndpoints") {}

export const layer = Layer.succeed(DirectEndpoints, {
  resolveAvailable: () => Effect.succeed([]),
  resolve: () => Effect.succeed([]),
});
