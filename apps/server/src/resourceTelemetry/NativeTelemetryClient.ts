// Stub for T3 Code's apps/server/src/resourceTelemetry/NativeTelemetryClient.ts.
// Simplcode doesn't port resource telemetry, and nothing provides this
// service; callers that look it up optionally find none. Grow this only as
// ported code needs more of the upstream interface.
import type { ResourceMonitorProcessTableEntry } from "@mp-lb/simplcode-contracts";
import * as Context from "effect/Context";
import type * as Effect from "effect/Effect";

export class NativeTelemetryClient extends Context.Service<
  NativeTelemetryClient,
  {
    /** Unported upstream members: calling one throws. */
    readonly [member: string]: any;
    readonly processIdentities?: Effect.Effect<
      ReadonlyArray<ResourceMonitorProcessTableEntry>,
      unknown
    >;
  }
>()("t3/resourceTelemetry/NativeTelemetryClient") {}

// Generated placeholders (`zap t t3port -- stub-cuts`): ported code uses these,
// but Simplcode doesn't support them; they throw when used.
/* eslint-disable */
import { unsupported as unsupportedExport, unsupportedLayer as emptyLayer, unsupportedLayerFactory as emptyLayerFactory } from "@mp-lb/simplcode-shared/simplcodeUnsupported";
export type layer<_A = any, _B = any, _C = any, _D = any> = any;
export const layer: any = emptyLayer;
