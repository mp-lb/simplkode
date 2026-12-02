import { type Envelope, parseEnvelope } from "./Envelope.ts";
import { channelOf, type RemotePairing } from "./pairing.ts";
import {
  RELAY_CONNECT_PATH,
  type RelayControl,
  REPLACED_CLOSE_CODE,
} from "./RelayControl.ts";
import { otherRole, type RemoteRole } from "./RemoteRole.ts";
import { pairingKeyBytes, seal, unseal } from "./sealing.ts";

/**
 * Where an end is: reaching the relay, connected but waiting for the other
 * end, connected to it, replaced by another copy of this end (it stops), or
 * closed for good.
 */
export type EndpointStatus =
  | "connecting"
  | "waiting"
  | "connected"
  | "replaced"
  | "closed";

export interface RemoteEndpoint {
  /** Sends an envelope to the other end; dropped unless `connected`. */
  readonly send: (envelope: Envelope) => void;
  readonly status: () => EndpointStatus;
  /** Disconnects for good. */
  readonly close: () => void;
}

/**
 * One end of a pairing, connected to its relay as `role`. It reconnects
 * after drops (waiting longer each time, up to `maxRetryMs`), seals what it
 * sends and unseals what it receives, and ignores anything that doesn't
 * decrypt.
 */
export const connectEndpoint = (input: {
  readonly pairing: RemotePairing;
  readonly role: RemoteRole;
  readonly onEnvelope: (envelope: Envelope) => void;
  readonly onStatus?: (status: EndpointStatus) => void;
  readonly maxRetryMs?: number;
}): RemoteEndpoint => {
  const maxRetryMs = input.maxRetryMs ?? 10_000;
  const key = pairingKeyBytes(input.pairing.key);
  const url = new URL(RELAY_CONNECT_PATH, input.pairing.relayUrl);
  url.searchParams.set("channel", channelOf(input.pairing));
  url.searchParams.set("role", input.role);
  let status: EndpointStatus = "connecting";
  let socket: WebSocket | null = null;
  let retryMs = 250;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  const ended = () => status === "closed" || status === "replaced";

  const setStatus = (next: EndpointStatus) => {
    if (status === next || ended()) return;
    status = next;
    input.onStatus?.(next);
  };

  const connect = () => {
    const current = new WebSocket(url);
    current.binaryType = "arraybuffer";
    socket = current;

    current.addEventListener("open", () => {
      retryMs = 250;
      setStatus("waiting");
    });

    current.addEventListener("message", (event: MessageEvent<unknown>) => {
      const { data } = event;

      if (typeof data === "string") {
        try {
          const control = JSON.parse(data) as RelayControl;
          if (control.type === "peer")
            setStatus(control.present ? "connected" : "waiting");
        } catch {
          // Not a control message: ignore.
        }

        return;
      }

      if (!(data instanceof ArrayBuffer)) return;
      const text = unseal(key, otherRole(input.role), new Uint8Array(data));
      const envelope = text === null ? null : parseEnvelope(text);
      if (envelope) input.onEnvelope(envelope);
    });

    current.addEventListener("close", (event) => {
      if (socket !== current) return;
      socket = null;
      if (event.code === REPLACED_CLOSE_CODE) setStatus("replaced");
      if (ended()) return;
      setStatus("connecting");
      retryTimer = setTimeout(connect, retryMs);
      retryMs = Math.min(retryMs * 2, maxRetryMs);
    });
  };

  connect();

  return {
    send: (envelope) => {
      if (status !== "connected" || socket?.readyState !== WebSocket.OPEN)
        return;
      socket.send(seal(key, input.role, JSON.stringify(envelope)));
    },
    status: () => status,
    close: () => {
      setStatus("closed");
      if (retryTimer) clearTimeout(retryTimer);
      socket?.close();
      socket = null;
    },
  };
};
