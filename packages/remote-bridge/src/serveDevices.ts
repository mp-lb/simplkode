import {
  type DeviceKeys,
  type Envelope,
  type FleetPart,
  type FleetSend,
  type ListedDevice,
  pairSecretOf,
  parseEnvelope,
  servingSecurity,
} from "@mp-lb/simplkode-remote-protocol";
import type { RemoteAdapter } from "./RemoteAdapter.ts";

type Local = ReturnType<RemoteAdapter["open"]>;

const parse = (text: string): Envelope | null => {
  try {
    return parseEnvelope(JSON.parse(text));
  } catch {
    return null;
  }
};

/**
 * A computer serving the fleet's devices (its part in `joinFleet`): talks
 * to each device on the account only end-to-end encrypted, with the secret
 * their two keys share, and opens a stream on `adapter` for each one a
 * device opens. A device that isn't `allowed` (it was removed) is refused.
 * Each device's streams are its own; they end when either side closes
 * them, or the device goes.
 */
export const serveDevices = (input: {
  /** This computer's device id. */
  readonly self: string;
  readonly keys: DeviceKeys;
  readonly adapter: RemoteAdapter;
  readonly send: FleetSend;
  readonly allowed?: (device: ListedDevice) => boolean;
}) => {
  // The account's devices by id, as the relay last listed them.
  let known = new Map<string, ListedDevice>();
  // Keyed by device, then by that device's stream number.
  const devices = new Map<string, Map<number, Local>>();

  const security = servingSecurity({
    secretWith: (id) => {
      const device = known.get(id);
      if (!device || id === input.self) return null;
      if (input.allowed && !input.allowed(device)) return null;
      return pairSecretOf({
        mine: input.keys,
        myId: input.self,
        theirKey: device.key,
        theirId: device.id,
      });
    },
    send: input.send,
  });

  const closeDevice = (device: string) => {
    security.forget(device);
    const streams = devices.get(device);
    devices.delete(device);
    for (const local of streams?.values() ?? []) local.close();
  };

  const closeAll = () => {
    for (const device of [...devices.keys()]) closeDevice(device);
    security.forgetAll();
  };

  const sendTo = (device: string, envelope: Envelope) =>
    security.send(device, JSON.stringify(envelope));

  const open = (device: string, stream: number, path: string) => {
    const streams = devices.get(device) ?? new Map<number, Local>();
    devices.set(device, streams);
    if (streams.has(stream)) return;

    const local = input.adapter.open(path, {
      onMessage: (data) => sendTo(device, { t: "data", stream, data }),
      onClose: (reason) => {
        if (!streams.delete(stream)) return;
        sendTo(
          device,
          reason === undefined
            ? { t: "close", stream }
            : { t: "close", stream, reason },
        );
      },
    });

    streams.set(stream, local);
  };

  const handle = (device: string, envelope: Envelope) => {
    const { stream } = envelope;

    switch (envelope.t) {
      case "open":
        return open(device, stream, envelope.path);
      case "data":
        return devices.get(device)?.get(stream)?.send(envelope.data);

      case "close": {
        const local = devices.get(device)?.get(stream);
        devices.get(device)?.delete(stream);
        local?.close();
      }
    }
  };

  const part: FleetPart = {
    receive: (device, message) => {
      // A new start replaces the device's connection, and its streams.
      if (message.t === "start") closeDevice(device);
      const wasSecure = security.isSecure(device);
      const text = security.receive(device, message);
      const envelope = text === null ? null : parse(text);
      if (envelope) return handle(device, envelope);
      // A sealed message that wasn't genuine ends that device's streams.
      if (wasSecure && !security.isSecure(device)) closeDevice(device);
    },
    onDevices: (listed) => {
      known = new Map(listed.map((device) => [device.id, device]));

      for (const id of [...devices.keys()]) {
        const device = known.get(id);
        if (!device?.online) closeDevice(id);
      }
    },
    onLinkStatus: (status) => {
      if (status !== "connected") closeAll();
    },
    close: closeAll,
  };

  return {
    ...part,
    /** `device` was removed: ends its streams, and refuses it from now on. */
    refuse: (device: string) => {
      closeDevice(device);
      security.refuse(device);
    },
  };
};

export type ServedDevices = ReturnType<typeof serveDevices>;
