// Stub for T3 Code's apps/server/src/usage/UsageLimitSources.ts.
// Simplcode doesn't poll external usage-limit sources (such as CLIProxy
// hubs): there are none, and no fallback reset time is known, as in the
// upstream reference's default. Grow this only as ported code needs more of
// the upstream interface.
import type { ProviderDriverKind, UsageLimitSourceSnapshot } from "@mp-lb/simplcode-contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Stream from "effect/Stream";

export class UsageLimitSources extends Context.Service<
  UsageLimitSources,
  {
    readonly current: Effect.Effect<ReadonlyArray<UsageLimitSourceSnapshot>>;
    readonly streamChanges: Stream.Stream<ReadonlyArray<UsageLimitSourceSnapshot>>;
    readonly refresh: Effect.Effect<void>;
    /** Unported upstream members: calling one throws. */
    readonly [member: string]: any;
  }
>()("t3/usage/UsageLimitSources") {}

export const layer = Layer.succeed(UsageLimitSources, {
  current: Effect.succeed([]),
  // Emits the (empty) current value once, as upstream's does: readers pair it
  // with provider changes and would otherwise never see one.
  streamChanges: Stream.concat(Stream.succeed([]), Stream.never),
  refresh: Effect.void,
});

export class UsageLimitResetFallback extends Context.Reference<{
  readonly resetAt: (
    driver: ProviderDriverKind,
    endpoint: string,
    model: string | null,
  ) => Effect.Effect<string | null>;
}>("t3/usage/UsageLimitResetFallback", {
  defaultValue: () => ({ resetAt: () => Effect.succeed(null) }),
}) {}

export const layerResetFallback = Layer.succeed(UsageLimitResetFallback, {
  resetAt: () => Effect.succeed(null),
});
