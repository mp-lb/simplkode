// Stub for T3 Code's apps/server/src/resourceTelemetry/ResourceAttribution.ts.
// Simplcode doesn't port resource telemetry; only the service type is used,
// by loggers that record attribution when one is provided. Grow this only as
// ported code needs more of the upstream interface.
import * as Context from "effect/Context";
import type * as Effect from "effect/Effect";

export interface ResourceAttributionRecord {
  readonly component: string;
  readonly operation: string;
  readonly logicalReadBytes?: number;
  readonly logicalWriteBytes?: number;
  readonly count?: number;
  readonly durationMs?: number;
}

export class ResourceAttribution extends Context.Service<
  ResourceAttribution,
  {
    readonly record: (input: ResourceAttributionRecord) => Effect.Effect<void>;
  }
>()("t3/resourceTelemetry/ResourceAttribution") {}
