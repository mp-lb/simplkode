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
    readonly processIdentities?: Effect.Effect<
      ReadonlyArray<ResourceMonitorProcessTableEntry>,
      unknown
    >;
  }
>()("t3/resourceTelemetry/NativeTelemetryClient") {}
