// Stub for T3 Code's apps/server/src/cloud/serviceLauncherClient.ts.
// Simplcode's server is never started by T3's boot-service launcher.
// Grow this only as ported code needs more of the upstream interface.
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { SimplcodeUnsupportedError } from "@mp-lb/simplcode-shared/simplcodeUnsupported";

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

/** Talks to T3's boot-service launcher; Simplcode's server is never managed by one. */
export class ServiceLauncherClient extends Context.Service<
  ServiceLauncherClient,
  {
    readonly managed: boolean;
    readonly protocol: undefined;
    readonly requestUpdate: (input: {
      readonly targetVersion: string;
      readonly dbPath: string;
    }) => Effect.Effect<string>;
    readonly prepareTrial: (input: { readonly baseDir: string }) => Effect.Effect<undefined>;
  }
>()("t3/cloud/serviceLauncherClient") {}

export const layer = Layer.succeed(ServiceLauncherClient, {
  managed: false,
  protocol: undefined,
  requestUpdate: () => Effect.die(new SimplcodeUnsupportedError("self-update through a launcher")),
  prepareTrial: () => Effect.succeed(undefined),
});
