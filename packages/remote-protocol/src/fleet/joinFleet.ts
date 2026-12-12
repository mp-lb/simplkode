import type { SecureMessage } from "../secure/SecureMessage.ts";
import { connectDevice, type DeviceLinkStatus } from "./connectDevice.ts";
import type { ListedDevice } from "./Device.ts";
import type { DeviceKeys } from "./deviceKeys.ts";
import type { FleetPart, FleetSend } from "./FleetPart.ts";

/**
 * This device in the fleet: its one connection to the relay, shared by the
 * parts it plays. `drive` (driving computers, see `driveComputers`) gets
 * messages coming back from computers; `serve` (a computer serving other
 * devices) gets messages sent to it. Each part is made with the `send` it
 * uses, which marks its messages' direction.
 */
export const joinFleet = <
  Drive extends FleetPart = FleetPart,
  Serve extends FleetPart = FleetPart,
>(input: {
  readonly relayUrl: string;
  readonly token: () => Promise<string>;
  readonly device: { readonly id: string; readonly name: string };
  readonly keys: DeviceKeys;
  readonly drive?: ((send: FleetSend) => Drive) | undefined;
  readonly serve?: ((send: FleetSend) => Serve) | undefined;
  readonly onStatus?: (status: DeviceLinkStatus) => void;
}): JoinedFleet<Drive, Serve> => {
  const send =
    (dir: "toComputer" | "toDevice"): FleetSend =>
    (to: string, message: SecureMessage) =>
      link.send(to, message, dir);

  const drive = input.drive?.(send("toComputer")) ?? null;
  const serve = input.serve?.(send("toDevice")) ?? null;
  const parts = [drive, serve].filter((part) => part !== null);

  const link = connectDevice({
    relayUrl: input.relayUrl,
    token: input.token,
    device: { ...input.device, serves: serve !== null, key: input.keys.key },
    onMessage: (from, message, dir) =>
      (dir === "toDevice" ? drive : serve)?.receive(from, message),
    onDevices: (devices) => {
      for (const part of parts) part.onDevices(devices);
    },
    onStatus: (status) => {
      for (const part of parts) part.onLinkStatus(status);
      input.onStatus?.(status);
    },
  });

  return {
    drive,
    serve,
    /** The relay connection's status. */
    status: link.status,
    /** Every device on the account, as the relay last listed them. */
    devices: link.devices,
    close: () => {
      link.close();
      for (const part of parts) part.close();
    },
  };
};

/** A device in the fleet, as `joinFleet` runs it. */
export interface JoinedFleet<
  Drive extends FleetPart = FleetPart,
  Serve extends FleetPart = FleetPart,
> {
  readonly drive: Drive | null;
  readonly serve: Serve | null;
  /** The relay connection's status. */
  readonly status: () => DeviceLinkStatus;
  /** Every device on the account, as the relay last listed them. */
  readonly devices: () => ReadonlyArray<ListedDevice>;
  readonly close: () => void;
}
