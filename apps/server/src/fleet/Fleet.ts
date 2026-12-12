import type { FleetState } from "@mp-lb/simplkode-app";
import type { RemoteStream } from "@mp-lb/simplkode-remote-protocol";
import * as Context from "effect/Context";
import type * as Effect from "effect/Effect";
import type * as Stream from "effect/Stream";

/**
 * This computer in the fleet: signing in to the MAP Lab account (which
 * joins it), serving the account's other devices, and reaching the
 * account's other computers for the window.
 */
export class Fleet extends Context.Service<
  Fleet,
  {
    readonly changes: Stream.Stream<FleetState>;
    readonly signIn: Effect.Effect<void>;
    readonly signOut: Effect.Effect<void>;
    readonly retry: (id: string) => Effect.Effect<void>;
    /** Removes a device from the fleet, on every computer. */
    readonly removeDevice: (id: string) => Effect.Effect<void>;
    readonly acknowledgeNewDevices: Effect.Effect<void>;
    /** Refuses devices another computer removed. */
    readonly forgetDevices: (
      devices: ReadonlyArray<{ readonly id: string; readonly key: string }>,
    ) => Effect.Effect<void>;
    /**
     * Opens a stream to `path` on computer `id`, while it's online; null
     * otherwise.
     */
    readonly open: (
      id: string,
      path: string,
      handlers: {
        readonly onMessage: (data: string) => void;
        readonly onClose: (reason?: string) => void;
      },
    ) => RemoteStream | null;
  }
>()("simplkode/fleet/Fleet") {}
