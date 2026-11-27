// Stub for T3 Code's apps/server/src/environment/RemoteOpenTargets.ts.
// Simplcode offers no remote "open in" targets. Grow this only as ported
// code needs more of the upstream interface.
import type { RemoteOpenTarget } from "@mp-lb/simplcode-contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

export class RemoteOpenTargets extends Context.Service<
  RemoteOpenTargets,
  {
    readonly resolveTargets: () => Effect.Effect<ReadonlyArray<RemoteOpenTarget>>;
  }
>()("t3/environment/RemoteOpenTargets") {}

export const layer = Layer.succeed(RemoteOpenTargets, { resolveTargets: () => Effect.succeed([]) });
