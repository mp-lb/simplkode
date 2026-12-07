import {
  parseSecureMessage,
  type RelayControl,
  relayCloseCodes,
} from "@mp-lb/simplkode-remote-protocol";
import type { WebSocket } from "ws";

/** One person's connections: their computer's bridge, and their phones. */
interface Room {
  bridge: WebSocket | null;
  readonly phones: Map<number, WebSocket>;
}

// Closes a connection that waits too long for the other side, so it
// reconnects. After a deploy, Cloud Run keeps old connections on the old
// instance for up to an hour, while new ones reach the new instance: this
// brings both ends back together on the new one.
const waitTimers = new WeakMap<WebSocket, ReturnType<typeof setTimeout>>();

const startWaiting = (socket: WebSocket | null, waitMs: number) => {
  if (!socket || waitTimers.has(socket)) return;

  waitTimers.set(
    socket,
    setTimeout(() => socket.close(1001, "Waited too long; reconnect"), waitMs),
  );
};

const stopWaiting = (socket: WebSocket | null) => {
  if (!socket) return;
  clearTimeout(waitTimers.get(socket));
  waitTimers.delete(socket);
};

const send = (socket: WebSocket | null | undefined, message: object) => {
  if (socket && socket.readyState === socket.OPEN)
    socket.send(JSON.stringify(message));
};

const control = (socket: WebSocket | null | undefined, message: RelayControl) =>
  send(socket, message);

/**
 * Who's connected, by account: each person's bridge and phones, and the
 * routing between them. A phone's messages go to the bridge tagged with
 * the phone; the bridge's go to the phone they name, untagged. They're
 * encrypted end to end: the relay reads only their kind and the phone.
 */
export const createRooms = (limits: {
  readonly phonesPerUser: number;
  readonly waitMs: number;
}) => {
  const rooms = new Map<string, Room>();
  let nextPhone = 1;

  const roomOf = (user: string) => {
    const room = rooms.get(user) ?? { bridge: null, phones: new Map() };
    rooms.set(user, room);
    return room;
  };

  const dropIfEmpty = (user: string, room: Room) => {
    if (!room.bridge && room.phones.size === 0) rooms.delete(user);
  };

  return {
    /** A computer signed in; a newer one replaces the older. */
    joinBridge: (user: string, socket: WebSocket) => {
      const room = roomOf(user);
      room.bridge?.close(
        relayCloseCodes.replaced,
        "Replaced by a newer connection",
      );

      room.bridge = socket;
      control(socket, { type: "peer", present: room.phones.size > 0 });
      if (room.phones.size === 0) startWaiting(socket, limits.waitMs);

      for (const phone of room.phones.values()) {
        stopWaiting(phone);
        control(phone, { type: "peer", present: true });
      }

      socket.on("message", (data) => {
        const message = parseSecureMessage(safeJson(data.toString()));
        if (!message || !("phone" in message)) return;
        const { phone, ...rest } = message;
        send(room.phones.get(phone), rest);
      });

      socket.on("close", () => {
        stopWaiting(socket);
        if (room.bridge !== socket) return;
        room.bridge = null;

        for (const phone of room.phones.values()) {
          startWaiting(phone, limits.waitMs);
          control(phone, { type: "peer", present: false });
        }

        dropIfEmpty(user, room);
      });
    },

    /** A phone signed in; false if the person has too many already. */
    joinPhone: (user: string, socket: WebSocket): boolean => {
      const room = roomOf(user);
      if (room.phones.size >= limits.phonesPerUser) return false;
      const id = nextPhone++;
      room.phones.set(id, socket);
      control(socket, { type: "peer", present: room.bridge !== null });
      if (!room.bridge) startWaiting(socket, limits.waitMs);
      stopWaiting(room.bridge);
      if (room.phones.size === 1)
        control(room.bridge, { type: "peer", present: true });

      socket.on("message", (data) => {
        const message = parseSecureMessage(safeJson(data.toString()));
        if (message && !("phone" in message))
          send(room.bridge, { ...message, phone: id });
      });

      socket.on("close", () => {
        stopWaiting(socket);
        room.phones.delete(id);
        control(room.bridge, { type: "left", phone: id });

        if (room.phones.size === 0) {
          startWaiting(room.bridge, limits.waitMs);
          control(room.bridge, { type: "peer", present: false });
        }

        dropIfEmpty(user, room);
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
