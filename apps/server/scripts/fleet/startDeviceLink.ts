// simplkode dev tool (not from T3 Code).
import {
  connectDevice,
  type ListedDevice,
} from "@mp-lb/simplkode-remote-protocol";
import * as Effect from "effect/Effect";
import type { FaultyLink } from "./faultyLink.ts";

/**
 * A bare fleet device on `link`: only its connection to the relay, for rows
 * about the relay itself. Closes with the scope.
 */
export const startDeviceLink = (input: {
  readonly link: FaultyLink;
  readonly account: string;
  readonly id: string;
  readonly serves: boolean;
}) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      let devices: ReadonlyArray<ListedDevice> = [];
      const link = connectDevice({
        relayUrl: input.link.url,
        token: async () => `token-${input.account}`,
        device: {
          id: input.id,
          name: input.id,
          serves: input.serves,
          key: `key-${input.id}`,
        },
        onMessage: () => {},
        onDevices: (next) => (devices = next),
      });
      return {
        link,
        /** The ids of the devices the relay lists as connected. */
        online: () =>
          devices
            .filter((device) => device.online)
            .map((device) => device.id)
            .toSorted(),
      };
    }),
    ({ link }) => Effect.sync(link.close),
  );
