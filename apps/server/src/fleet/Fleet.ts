import type { AppClient, FleetState } from "@mp-lb/simplkode-app";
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
    /** Signs in in a browser (opening it here if asked); ends when done. */
    readonly signIn: (openBrowser: boolean) => Effect.Effect<void>;
    /** Finishes a sign-in with the address its page came back to. */
    readonly finishSignIn: (address: string) => Effect.Effect<boolean>;
    readonly signOut: Effect.Effect<void>;
    /**
     * Makes `call` to each other computer's app as it comes online (and to
     * those online now), in the background.
     */
    readonly whenOnline: (
      call: (app: AppClient) => Effect.Effect<unknown, unknown>,
    ) => Effect.Effect<void>;
    /** Makes `call` to every other computer online now, in the background. */
    readonly reachAll: (
      call: (app: AppClient) => Effect.Effect<unknown, unknown>,
    ) => Effect.Effect<void>;
    readonly onlinePeers: Effect.Effect<
      ReadonlyArray<{
        readonly client: AppClient;
        readonly capabilities: ReadonlyArray<string>;
      }>
    >;
    readonly settingsSynced: (client?: AppClient) => Effect.Effect<void>;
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
