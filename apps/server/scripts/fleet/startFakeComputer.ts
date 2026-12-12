// simplkode dev tool (not from T3 Code).
import { serveDevices } from "@mp-lb/simplkode-remote-bridge";
import {
  type FleetSend,
  joinFleet,
  newDeviceKeys,
} from "@mp-lb/simplkode-remote-protocol";
import {
  SERVER_DESCRIPTOR_PATH,
  type ServerDescriptor,
} from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import type { FaultyLink } from "./faultyLink.ts";

/**
 * A computer in the fleet with no server behind it: it answers its
 * descriptor with `descriptor` (another version of simplkode) and refuses
 * every other path. Closes with the scope.
 */
export const startFakeComputer = (input: {
  readonly link: FaultyLink;
  readonly account: string;
  readonly id: string;
  readonly descriptor: ServerDescriptor;
}) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const keys = newDeviceKeys();
      return joinFleet({
        relayUrl: input.link.url,
        token: async () => `token-${input.account}`,
        device: { id: input.id, name: input.id },
        keys,
        drive: undefined,
        serve: (send: FleetSend) =>
          serveDevices({
            self: input.id,
            keys,
            send,
            allowed: () => true,
            adapter: {
              open: (path, { onMessage, onClose }) => {
                queueMicrotask(() => {
                  if (path === SERVER_DESCRIPTOR_PATH)
                    onMessage(JSON.stringify(input.descriptor));
                  onClose();
                });
                return { send: () => {}, close: () => {} };
              },
            },
          }),
      });
    }),
    (joined) => Effect.sync(() => joined.close()),
  );
