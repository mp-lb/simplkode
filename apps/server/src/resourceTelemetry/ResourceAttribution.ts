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
    /** Unported upstream members: calling one throws. */
    readonly [member: string]: any;
    readonly record: (input: ResourceAttributionRecord) => Effect.Effect<void>;
  }
>()("t3/resourceTelemetry/ResourceAttribution") {}

// Generated placeholders (`zap t t3port -- stub-cuts`): ported code uses these,
// but Simplcode doesn't support them; they throw when used.
/* eslint-disable */
import { unsupported as unsupportedExport, unsupportedLayer as emptyLayer, unsupportedLayerFactory as emptyLayerFactory } from "@mp-lb/simplcode-shared/simplcodeUnsupported";
export type layer<_A = any, _B = any, _C = any, _D = any> = any;
export const layer: any = emptyLayer;
