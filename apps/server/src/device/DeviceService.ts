// Stub for T3 Code's apps/server/src/device/DeviceService.ts.
// Simplcode doesn't port device control (simulators, emulators), so no
// thread ever holds a device. Grow this only as ported code needs more of
// the upstream interface.
import type { ThreadId } from "@mp-lb/simplcode-contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

export interface DeviceSession {
  readonly hostId: string;
  readonly deviceId: string;
}

export class DeviceService extends Context.Service<
  DeviceService,
  {
    /** Unported upstream members: calling one throws. */
    readonly [member: string]: any;
    readonly sessionsForThread: (threadId: ThreadId) => Effect.Effect<ReadonlyArray<DeviceSession>>;
    readonly close: (input: {
      readonly threadId: ThreadId;
      readonly hostId: string;
      readonly deviceId: string;
    }) => Effect.Effect<void>;
  }
>()("t3/device/DeviceService") {}

export const layer = Layer.succeed(DeviceService, {
  sessionsForThread: () => Effect.succeed([]),
  close: () => Effect.void,
});

// Generated placeholders (`zap t t3port -- stub-cuts`): ported code uses these,
// but Simplcode doesn't support them; they throw when used.
/* eslint-disable */
import { unsupported as unsupportedExport, unsupportedLayer as emptyLayer, unsupportedLayerFactory as emptyLayerFactory } from "@mp-lb/simplcode-shared/simplcodeUnsupported";
export type stateStream<_A = any, _B = any, _C = any, _D = any> = any;
export const stateStream: any = unsupportedExport("apps/server/src/device/DeviceService.ts", "stateStream");
