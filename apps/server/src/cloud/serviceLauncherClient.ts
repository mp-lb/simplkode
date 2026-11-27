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
