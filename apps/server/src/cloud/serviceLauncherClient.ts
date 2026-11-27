// Stub for T3 Code's apps/server/src/cloud/serviceLauncherClient.ts.
// Simplcode's server is never started by T3's boot-service launcher.
// Grow this only as ported code needs more of the upstream interface.
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";

export interface ServiceLauncherProcess {
  readonly connected: boolean;
  readonly send: (message: unknown, callback?: (error: Error | null) => void) => boolean;
  readonly on: (
    event: "message" | "disconnect",
    listener: (...args: ReadonlyArray<unknown>) => void,
  ) => void;
  readonly off: (
    event: "message" | "disconnect",
    listener: (...args: ReadonlyArray<unknown>) => void,
  ) => void;
}

/** The launcher's IPC channel; never connected, since no launcher starts Simplcode's server. */
export const ServiceLauncherHostProcess = Context.Reference<ServiceLauncherProcess>(
  "t3/cloud/serviceLauncherHostProcess",
  {
    defaultValue: () => ({
      connected: false,
      send: () => false,
      on: () => {},
      off: () => {},
    }),
  },
);

export const resolveServiceLauncherMode = () => Effect.succeed({ managed: false });

// Generated placeholders (`zap t t3port -- stub-cuts`): ported code uses these,
// but Simplcode doesn't support them; they throw when used.
/* eslint-disable */
import { unsupported as unsupportedExport, unsupportedLayer as emptyLayer, unsupportedLayerFactory as emptyLayerFactory } from "@mp-lb/simplcode-shared/simplcodeUnsupported";
export type ServiceLauncherClient<_A = any, _B = any, _C = any, _D = any> = any;
export const ServiceLauncherClient: any = unsupportedExport("apps/server/src/cloud/serviceLauncherClient.ts", "ServiceLauncherClient");
export type layer<_A = any, _B = any, _C = any, _D = any> = any;
export const layer: any = emptyLayer;
