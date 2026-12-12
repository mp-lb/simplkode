import type { RemoteStream } from "../openStreams.ts";
import type { FleetComputer } from "./ComputerState.ts";
import { type ComputerLink, computerLink } from "./computerLink.ts";
import type { ListedDevice } from "./Device.ts";
import type { DeviceKeys } from "./deviceKeys.ts";
import type { FleetPart, FleetSend } from "./FleetPart.ts";
import { pairSecretOf } from "./pairSecretOf.ts";
import type { VersionCheck } from "./VersionCheck.ts";

/**
 * Driving the fleet's computers: one `computerLink` per computer on the
 * account (any device that serves, other than this one), each the only
 * owner of that computer's state and retries. `computers()` is what the UI
 * reads; `open` reaches a computer's server while it's online.
 */
export const driveComputers = (input: {
  /** This device's id. */
  readonly self: string;
  readonly keys: DeviceKeys;
  readonly send: FleetSend;
  /** The computers' descriptor path, such as `/descriptor`. */
  readonly descriptorPath: string;
  readonly checkVersion: VersionCheck;
  /** Whether to reach a computer at all; false for one that was removed. */
  readonly allowed?: (device: ListedDevice) => boolean;
  readonly onChange?: () => void;
}) => {
  const links = new Map<
    string,
    { readonly link: ComputerLink; device: ListedDevice }
  >();

  const changed = () => input.onChange?.();

  const linkFor = (device: ListedDevice) => {
    const known = links.get(device.id);

    // A device with a new key is a new device: start over with it.
    if (known && known.device.key !== device.key) {
      known.link.close();
      links.delete(device.id);
    } else if (known) {
      known.device = device;
      return known.link;
    }

    const secret = pairSecretOf({
      mine: input.keys,
      myId: input.self,
      theirKey: device.key,
      theirId: device.id,
    });

    if (!secret) return null;

    const link = computerLink({
      device: input.self,
      secret,
      send: (message) => input.send(device.id, message),
      descriptorPath: input.descriptorPath,
      checkVersion: input.checkVersion,
      onState: changed,
    });

    links.set(device.id, { link, device });
    return link;
  };

  let listed: ReadonlyArray<ListedDevice> = [];

  // Links to the listed computers it may reach, and drops the rest.
  const sync = () => {
    const reachable = listed.filter(
      (device) =>
        device.serves &&
        device.id !== input.self &&
        (input.allowed?.(device) ?? true),
    );

    const ids = new Set(reachable.map((device) => device.id));

    for (const [id, { link }] of links)
      if (!ids.has(id)) {
        link.close();
        links.delete(id);
      }

    for (const device of reachable) linkFor(device)?.setPresent(device.online);
    changed();
  };

  const part: FleetPart = {
    receive: (from, message) => links.get(from)?.link.receive(message),
    onDevices: (devices) => {
      listed = devices;
      sync();
    },
    // Off the relay, every computer is out of reach (but still listed).
    onLinkStatus: (status) => {
      if (status !== "connected")
        for (const { link } of links.values()) link.setPresent(false);
      changed();
    },
    close: () => {
      for (const { link } of links.values()) link.close();
      links.clear();
    },
  };

  return {
    ...part,
    /** The computers this device can drive, with each one's state. */
    computers: (): ReadonlyArray<FleetComputer> =>
      [...links.values()].map(({ link, device }) => ({
        id: device.id,
        name: device.name,
        lastSeen: device.online ? Date.now() : device.lastSeen,
        state: link.state(),
        version: link.version(),
      })),
    /** Opens a stream to `path` on computer `id`; null if it isn't known. */
    open: (
      id: string,
      path: string,
      handlers: Parameters<ComputerLink["open"]>[1],
    ): RemoteStream | null => links.get(id)?.link.open(path, handlers) ?? null,
    /** Checks which computers it may reach again (after `allowed` changed). */
    recheck: sync,
    /** Tries every computer that isn't online again now. */
    retry: () => {
      for (const { link } of links.values()) link.retry();
    },
  };
};

export type DrivenComputers = ReturnType<typeof driveComputers>;
