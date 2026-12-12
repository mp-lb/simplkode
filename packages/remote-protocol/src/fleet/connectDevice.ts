import { relayCloseCodes } from "../relayCloseCodes.ts";
import type { SecureMessage } from "../secure/SecureMessage.ts";
import type { Device, ListedDevice } from "./Device.ts";
import { FLEET_CONNECT_PATH, type FleetControl } from "./FleetControl.ts";
import { type FleetDirection, parseFleetMessage } from "./FleetMessage.ts";
import { parseListedDevices } from "./parseListedDevices.ts";

/**
 * Where a device's connection to the relay is: connecting (or waiting to
 * try again), connected, replaced by another connection of this device,
 * refused (sign in again), or closed. The last three are final.
 */
export type DeviceLinkStatus =
  | "connecting"
  | "connected"
  | "replaced"
  | "unauthorized"
  | "closed";

const finalByCode: Record<number, DeviceLinkStatus> = {
  [relayCloseCodes.replaced]: "replaced",
  [relayCloseCodes.unauthorized]: "unauthorized",
};

/**
 * One device's connection to the relay (v2), signed in with `token()`
 * (asked again on every connection, so it can refresh). It's the only
 * thing that retries the relay: after a drop it waits longer each time,
 * up to `maxRetryMs`. It hears the account's devices (`onDevices`) and
 * messages from them (`onMessage`, with the sender), and sends to one.
 */
export const connectDevice = (input: {
  readonly relayUrl: string;
  readonly token: () => Promise<string>;
  readonly device: Device;
  readonly onMessage: (
    from: string,
    message: SecureMessage,
    dir: FleetDirection,
  ) => void;
  readonly onDevices?: (devices: ReadonlyArray<ListedDevice>) => void;
  readonly onStatus?: (status: DeviceLinkStatus) => void;
  readonly maxRetryMs?: number;
}) => {
  const maxRetryMs = input.maxRetryMs ?? 10_000;
  const url = new URL(FLEET_CONNECT_PATH, input.relayUrl);
  let status: DeviceLinkStatus = "connecting";
  let socket: WebSocket | null = null;
  let retryMs = 250;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let devices: ReadonlyArray<ListedDevice> = [];

  const ended = () =>
    status === "closed" || status === "replaced" || status === "unauthorized";

  const setStatus = (next: DeviceLinkStatus) => {
    if (status === next || ended()) return;
    status = next;
    input.onStatus?.(next);
  };

  const retry = () => {
    if (ended()) return;
    setStatus("connecting");
    retryTimer = setTimeout(connect, retryMs);
    retryMs = Math.min(retryMs * 2, maxRetryMs);
  };

  const receive = (text: string) => {
    let value: unknown;

    try {
      value = JSON.parse(text);
    } catch {
      return;
    }

    const control = value as { type?: unknown; devices?: unknown };

    if (control.type === "devices") {
      devices = parseListedDevices(control.devices);
      setStatus("connected");
      input.onDevices?.(devices);
      return;
    }

    const message = parseFleetMessage(value);

    if (message) {
      const { peer, dir, ...rest } = message;
      input.onMessage(peer, rest as SecureMessage, dir);
    }
  };

  const connect = () => {
    retryTimer = null;

    input.token().then(
      (token) => {
        if (ended()) return;
        const current = new WebSocket(url);
        socket = current;

        current.addEventListener("open", () => {
          const hello: FleetControl = {
            type: "hello",
            token,
            device: input.device,
          };

          current.send(JSON.stringify(hello));
        });

        current.addEventListener("message", (event: MessageEvent<unknown>) => {
          if (typeof event.data !== "string") return;
          retryMs = 250;
          receive(event.data);
        });

        current.addEventListener("close", (event) => {
          if (socket !== current) return;
          socket = null;
          const final = finalByCode[event.code];
          if (final) setStatus(final);
          retry();
        });
      },
      // No token (offline, or the refresh failed for now): try again later.
      retry,
    );
  };

  connect();

  return {
    /** Sends a message to device `to`; dropped unless connected. */
    send: (to: string, message: SecureMessage, dir: FleetDirection) => {
      if (status !== "connected" || socket?.readyState !== WebSocket.OPEN)
        return;
      socket.send(JSON.stringify({ ...message, peer: to, dir }));
    },
    status: () => status,
    /** The account's devices, as the relay last listed them. */
    devices: () => devices,
    /** Disconnects for good. */
    close: () => {
      setStatus("closed");
      if (retryTimer) clearTimeout(retryTimer);
      socket?.close();
      socket = null;
    },
  };
};

export type DeviceLink = ReturnType<typeof connectDevice>;
