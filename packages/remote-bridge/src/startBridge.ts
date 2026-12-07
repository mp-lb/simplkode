import {
  computerSecurity,
  connectEndpoint,
  type EndpointStatus,
  type Envelope,
  type PairingStore,
  parseEnvelope,
  type PhoneMessage,
} from "@mp-lb/simplcode-remote-protocol";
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
 * Runs the bridge: connects to the relay as this person's computer (signed
 * in with `token()`), pairs phones with the PIN in `pairing`, and talks to
 * each only end-to-end encrypted. It opens a stream on `adapter` for each
 * one a phone opens, and passes messages between them. Each phone's
 * streams are its own; they end when either side closes them or the phone
 * goes.
 */
export const startBridge = (input: {
  readonly relayUrl: string;
  readonly token: () => Promise<string>;
  readonly adapter: RemoteAdapter;
  readonly pairing: PairingStore;
  readonly onStatus?: (status: EndpointStatus) => void;
}) => {
  // Keyed by phone, then by that phone's stream number.
  const phones = new Map<number, Map<number, Local>>();

  const security = computerSecurity({
    store: input.pairing,
    send: (phone, message) => endpoint.send({ ...message, phone }),
  });

  const closePhone = (phone: number) => {
    security.forget(phone);
    const streams = phones.get(phone);
    phones.delete(phone);
    for (const local of streams?.values() ?? []) local.close();
  };

  const closeAll = () => {
    for (const phone of [...phones.keys()]) closePhone(phone);
    security.forgetAll();
  };

  const sendTo = (phone: number, envelope: Envelope) =>
    security.send(phone, JSON.stringify(envelope));

  const open = (phone: number, stream: number, path: string) => {
    const streams = phones.get(phone) ?? new Map<number, Local>();
    phones.set(phone, streams);
    if (streams.has(stream)) return;

    const local = input.adapter.open(path, {
      onMessage: (data) => sendTo(phone, { t: "data", stream, data }),
      onClose: (reason) => {
        if (!streams.delete(stream)) return;
        sendTo(
          phone,
          reason === undefined
            ? { t: "close", stream }
            : { t: "close", stream, reason },
        );
      },
    });

    streams.set(stream, local);
  };

  const receive = (phone: number, envelope: Envelope) => {
    const { stream } = envelope;

    switch (envelope.t) {
      case "open":
        return open(phone, stream, envelope.path);
      case "data":
        return phones.get(phone)?.get(stream)?.send(envelope.data);

      case "close": {
        const local = phones.get(phone)?.get(stream);
        phones.get(phone)?.delete(stream);
        local?.close();
      }
    }
  };

  const endpoint = connectEndpoint({
    relayUrl: input.relayUrl,
    role: "bridge",
    token: input.token,
    onStatus: (status) => {
      if (status !== "connected") closeAll();
      input.onStatus?.(status);
    },
    onPhoneLeft: closePhone,
    onMessage: ({ phone, ...message }: PhoneMessage) => {
      const wasSecure = security.isSecure(phone);
      const text = security.receive(phone, message);
      const envelope = text === null ? null : parse(text);
      if (envelope) return receive(phone, envelope);
      // A sealed message that wasn't genuine ends that phone's streams.
      if (wasSecure && !security.isSecure(phone)) closePhone(phone);
    },
  });

  return {
    status: endpoint.status,
    /**
     * `device` was removed from the pairing store: ends its phones'
     * streams, and tells them to pair again.
     */
    revoke: (device: string) => {
      const revoked = security.phonesOf(device);
      security.revoke(device);
      for (const phone of revoked) closePhone(phone);
    },
    stop: () => {
      closeAll();
      endpoint.close();
    },
  };
};
