import {
  type Device,
  type FleetControl,
  type ListedDevice,
  parseFleetMessage,
  relayCloseCodes,
} from "@mp-lb/simplkode-remote-protocol";
import type { WebSocket } from "ws";
import { waitTimers } from "./waitTimers.ts";

/** A device the relay knows on an account, connected or not. */
interface Entry {
  device: Device;
  socket: WebSocket | null;
  lastSeen: number;
}

const send = (socket: WebSocket | null | undefined, message: object) => {
  if (socket && socket.readyState === socket.OPEN)
    socket.send(JSON.stringify(message));
};

/**
 * The fleet's rooms (v2): each account's devices, by device id, and the
 * routing between them. A device's message names the device it's for in
 * `peer`; the relay delivers it with `peer` naming the sender. Every
 * device hears the account's device list when it joins and whenever it
 * changes. Restore previously seen clients as offline after a restart.
 */
export const createFleetRooms = (limits: {
  readonly devicesPerUser: number;
  readonly waitMs: number;
}) => {
  const rooms = new Map<string, Map<string, Entry>>();
  const waiting = waitTimers(limits.waitMs);

  const listOf = (room: Map<string, Entry>): Array<ListedDevice> =>
    [...room.values()].map(({ device, socket, lastSeen }) => ({
      ...device,
      online: socket !== null,
      lastSeen: socket ? Date.now() : lastSeen,
    }));

  // Tells every connected device the list, and makes a device that's alone
  // wait (see waitTimers) and one that isn't stop waiting.
  const changed = (room: Map<string, Entry>) => {
    const message: FleetControl = { type: "devices", devices: listOf(room) };
    const online = [...room.values()].filter((entry) => entry.socket);

    for (const entry of online) {
      send(entry.socket, message);
      if (online.length === 1) waiting.start(entry.socket);
      else waiting.stop(entry.socket);
    }
  };

  // Makes room for one more device: forgets the one gone longest, if any.
  const makeRoom = (room: Map<string, Entry>) => {
    if (room.size < limits.devicesPerUser) return true;

    const gone = [...room.values()]
      .filter((entry) => !entry.socket)
      .toSorted((a, b) => a.lastSeen - b.lastSeen)[0];

    if (!gone) return false;
    room.delete(gone.device.id);
    return true;
  };

  return {
    restore(
      user: string,
      clients: ReadonlyArray<{ device: Device; lastSeen: number }>,
    ) {
      const room = rooms.get(user);
      if (!room) return;
      const before = room.size;

      for (const { device, lastSeen } of clients) {
        if (room.size >= limits.devicesPerUser) break;
        if (!room.has(device.id))
          room.set(device.id, { device, lastSeen, socket: null });
      }

      if (room.size !== before) changed(room);
    },
    /** A device signed in; false if the account has too many connected. */
    join: (user: string, device: Device, socket: WebSocket): boolean => {
      const room = rooms.get(user) ?? new Map<string, Entry>();
      rooms.set(user, room);
      const existing = room.get(device.id);
      if (!existing && !makeRoom(room)) return false;

      // The same device connected again: the newer connection wins.
      if (existing?.socket)
        existing.socket.close(
          relayCloseCodes.replaced,
          "Replaced by a newer connection",
        );

      const entry: Entry = { device, socket, lastSeen: Date.now() };
      room.set(device.id, entry);
      changed(room);

      socket.on("message", (data) => {
        const message = parseFleetMessage(safeJson(data.toString()));
        if (!message || message.peer === device.id) return;
        const target = room.get(message.peer)?.socket;
        send(target, { ...message, peer: device.id });
      });

      socket.on("close", () => {
        waiting.stop(socket);
        if (entry.socket !== socket) return;
        entry.socket = null;
        entry.lastSeen = Date.now();
        changed(room);
      });

      return true;
    },
  };
};

const safeJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};
