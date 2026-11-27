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

// Generated placeholders (`zap t t3port -- stub-cuts`): ported code uses these,
// but Simplcode doesn't support them; they throw when used.
/* eslint-disable */
import { unsupported as unsupportedExport, unsupportedLayer as emptyLayer, unsupportedLayerFactory as emptyLayerFactory } from "@mp-lb/simplcode-shared/simplcodeUnsupported";
export type UsageLimitSources<_A = any, _B = any, _C = any, _D = any> = any;
export const UsageLimitSources: any = unsupportedExport("apps/server/src/usage/UsageLimitSources.ts", "UsageLimitSources");
export type layer<_A = any, _B = any, _C = any, _D = any> = any;
export const layer: any = emptyLayer;
export type layerResetFallback<_A = any, _B = any, _C = any, _D = any> = any;
export const layerResetFallback: any = emptyLayer;
