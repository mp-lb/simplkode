// simplkode dev tool (not from T3 Code).
import { makeAppClient } from "@mp-lb/simplkode-app";
import {
  computerWebSocket,
  driveComputers,
  type FleetSend,
  joinFleet,
  newDeviceKeys,
} from "@mp-lb/simplkode-remote-protocol";
import {
  descriptorCheck,
  makeSessionsClient,
  SERVER_DESCRIPTOR_PATH,
} from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import type { FaultyLink } from "./faultyLink.ts";

/**
 * A phone signed in to `account` on `link` (so in the fleet, with its own
 * keys), and the window's own sessions and app clients for `computer`
 * over it, as the phone page makes them. Lives as long as the scope.
 */
export const startPhone = (input: {
  readonly link: FaultyLink;
  readonly account: string;
  readonly computer: string;
}) =>
  Effect.gen(function* () {
    const id = `phone-${crypto.randomUUID()}`;
    const keys = newDeviceKeys();
    const joined = yield* Effect.acquireRelease(
      Effect.sync(() =>
        joinFleet({
          relayUrl: input.link.url,
          token: async () => `token-${input.account}`,
          device: { id, name: "Fleet phone" },
          keys,
          drive: (send: FleetSend) =>
            driveComputers({
              self: id,
              keys,
              send,
              descriptorPath: SERVER_DESCRIPTOR_PATH,
              checkVersion: descriptorCheck,
            }),
        }),
      ),
      (fleet) => Effect.sync(fleet.close),
    );
    const drive = joined.drive!;
    const webSocket = computerWebSocket(drive, input.computer);
    const sessions = yield* makeSessionsClient(
      Effect.succeed("remote:/sessions"),
      { webSocket },
    );
    const app = yield* makeAppClient(Effect.succeed("remote:/app"), {
      webSocket,
    });

    const state = () =>
      drive.computers().find((one) => one.id === input.computer)?.state ?? null;
    return {
      phone: {
        id,
        joined,
        /** Its state with the computer, or null while it doesn't know it. */
        state,
        online: () => state()?.status === "online",
      },
      sessions,
      app,
    };
  });

export type Phone = Effect.Success<ReturnType<typeof startPhone>>;
