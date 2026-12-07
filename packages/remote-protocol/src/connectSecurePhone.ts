import { connectEndpoint, type EndpointStatus } from "./connectEndpoint.ts";
import type { Envelope } from "./Envelope.ts";
import { openStreams } from "./openStreams.ts";
import { parseEnvelope } from "./parseEnvelope.ts";
import {
  type PhoneSecurityState,
  phoneSecurity,
  type StoredPairing,
} from "./secure/phoneSecurity.ts";

const parse = (text: string): Envelope | null => {
  try {
    return parseEnvelope(JSON.parse(text));
  } catch {
    return null;
  }
};

/**
 * A phone's connection to its computer: through the relay, signed in with
 * `token()`, encrypted end to end once paired (the PIN, the first time).
 * `streams` reach the computer's server; they work while `security()` is
 * `secure`, and all end when the computer goes.
 */
export const connectSecurePhone = (input: {
  readonly relayUrl: string;
  readonly token: () => Promise<string>;
  readonly pairing: {
    readonly read: () => StoredPairing | null;
    readonly write: (pairing: StoredPairing | null) => void;
  };
  readonly deviceName: string;
  /** Something changed: the relay status or the security state. */
  readonly onChange?: () => void;
  /** Every envelope, both ways, before encryption: for debugging. */
  readonly onEnvelope?: (
    envelope: Envelope,
    from: "phone" | "computer",
  ) => void;
}) => {
  let security: PhoneSecurityState = { step: "idle" };

  const streams = openStreams((envelope) => {
    input.onEnvelope?.(envelope, "phone");
    secure.send(JSON.stringify(envelope));
  });

  const secure = phoneSecurity({
    send: (message) => endpoint.send(message),
    pairing: input.pairing,
    deviceName: input.deviceName,
    onState: (next) => {
      security = next;
      if (next.step !== "secure") streams.dropAll("Not connected securely");
      input.onChange?.();
    },
  });

  const endpoint = connectEndpoint({
    relayUrl: input.relayUrl,
    role: "phone",
    token: input.token,
    onMessage: (message) => {
      const text = secure.receive(message);
      const envelope = text === null ? null : parse(text);
      if (!envelope) return;
      input.onEnvelope?.(envelope, "computer");
      streams.receive(envelope);
    },
    onStatus: (status: EndpointStatus) => {
      if (status === "connected") secure.begin();
      else secure.end();
      input.onChange?.();
    },
  });

  return {
    streams,
    /** The relay connection's status. */
    status: endpoint.status,
    /** Where encryption is; streams work only when `secure`. */
    security: () => security,
    /** Pairs with the PIN; false if it isn't six digits. */
    pair: secure.pair,
    close: endpoint.close,
  };
};

export type SecurePhone = ReturnType<typeof connectSecurePhone>;
