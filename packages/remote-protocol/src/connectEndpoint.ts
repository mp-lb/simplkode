import type { Envelope, PhoneEnvelope } from "./Envelope.ts";
import { parseEnvelope } from "./parseEnvelope.ts";
import { RELAY_CONNECT_PATH, relayCloseCodes } from "./relayCloseCodes.ts";
import type { RelayControl } from "./RelayControl.ts";
import type { RemoteRole } from "./RemoteRole.ts";

/**
 * Where an end is: reaching the relay, connected but waiting for the other
 * side, connected to it, replaced by another copy of this computer, refused
 * (sign in again), or closed. The last three are final.
 */
export type EndpointStatus =
  | "connecting"
  | "waiting"
  | "connected"
  | "replaced"
  | "unauthorized"
  | "closed";

export interface RemoteEndpoint<Sent> {
  /** Sends an envelope to the other side; dropped unless `connected`. */
  readonly send: (envelope: Sent) => void;
  readonly status: () => EndpointStatus;
  /**
   * True once `connected`, at once if it is already; false if that takes
   * longer than `timeoutMs`, or the connection ends for good.
   */
  readonly whenConnected: (timeoutMs: number) => Promise<boolean>;
  /** Disconnects for good. */
  readonly close: () => void;
}

const finalByCode: Record<number, EndpointStatus> = {
  [relayCloseCodes.replaced]: "replaced",
  [relayCloseCodes.unauthorized]: "unauthorized",
};

/**
 * One end, connected to the relay as `role` and signed in with `token()`
 * (asked again on every connection, so it can refresh). It reconnects
 * after drops, waiting longer each time up to `maxRetryMs`. The bridge's
 * envelopes name their phone; a phone's don't.
 */
export const connectEndpoint = <R extends RemoteRole>(input: {
  readonly relayUrl: string;
  readonly role: R;
  readonly token: () => Promise<string>;
  readonly onEnvelope: (
    envelope: R extends "bridge" ? PhoneEnvelope : Envelope,
  ) => void;
  /** The bridge only: a phone went. */
  readonly onPhoneLeft?: (phone: number) => void;
  readonly onStatus?: (status: EndpointStatus) => void;
  readonly maxRetryMs?: number;
}): RemoteEndpoint<R extends "bridge" ? PhoneEnvelope : Envelope> => {
  const maxRetryMs = input.maxRetryMs ?? 10_000;
  const url = new URL(RELAY_CONNECT_PATH, input.relayUrl);
  url.searchParams.set("role", input.role);
  let status: EndpointStatus = "connecting";
  let socket: WebSocket | null = null;
  let retryMs = 250;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  const waiters = new Set<() => void>();

  const ended = () =>
    status === "closed" || status === "replaced" || status === "unauthorized";

  const setStatus = (next: EndpointStatus) => {
    if (status === next || ended()) return;
    status = next;
    input.onStatus?.(next);
    for (const waiter of waiters) waiter();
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

    const control = value as Partial<RelayControl>;
    if (control.type === "peer")
      return setStatus(control.present ? "connected" : "waiting");
    if (control.type === "left" && typeof control.phone === "number")
      return input.onPhoneLeft?.(control.phone);

    const envelope = parseEnvelope(value);
    if (envelope)
      input.onEnvelope(
        envelope as R extends "bridge" ? PhoneEnvelope : Envelope,
      );
  };

  const connect = () => {
    retryTimer = null;

    input.token().then(
      (token) => {
        if (ended()) return;
        const current = new WebSocket(url);
        socket = current;

        current.addEventListener("open", () => {
          retryMs = 250;
          const hello: RelayControl = { type: "hello", token };
          current.send(JSON.stringify(hello));
        });

        current.addEventListener("message", (event: MessageEvent<unknown>) => {
          if (typeof event.data === "string") receive(event.data);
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
    send: (envelope) => {
      if (status !== "connected" || socket?.readyState !== WebSocket.OPEN)
        return;
      socket.send(JSON.stringify(envelope));
    },
    status: () => status,
    whenConnected: (timeoutMs) =>
      new Promise((resolve) => {
        const settle = (connected: boolean) => {
          clearTimeout(timer);
          waiters.delete(check);
          resolve(connected);
        };

        const check = () => {
          if (status === "connected") settle(true);
          else if (ended()) settle(false);
        };

        const timer = setTimeout(() => settle(false), timeoutMs);
        waiters.add(check);
        check();
      }),
    close: () => {
      setStatus("closed");
      if (retryTimer) clearTimeout(retryTimer);
      socket?.close();
      socket = null;
    },
  };
};
