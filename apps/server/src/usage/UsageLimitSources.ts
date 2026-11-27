// Stub for T3 Code's apps/server/src/usage/UsageLimitSources.ts.
// Simplcode doesn't poll external usage-limit sources (such as CLIProxy
// hubs), so no fallback reset time is known, as in the upstream reference's
// default. Grow this only as ported code needs more of the upstream
// interface.
import type { ProviderDriverKind } from "@mp-lb/simplcode-contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";

export class UsageLimitResetFallback extends Context.Reference<{
  readonly resetAt: (
    driver: ProviderDriverKind,
    endpoint: string,
    model: string | null,
  ) => Effect.Effect<string | null>;
}>("t3/usage/UsageLimitResetFallback", {
  defaultValue: () => ({ resetAt: () => Effect.succeed(null) }),
}) {}
