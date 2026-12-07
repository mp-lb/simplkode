import {
  connectEndpoint,
  type EndpointStatus,
  type PhoneEnvelope,
} from "@mp-lb/simplcode-remote-protocol";
import type { RemoteAdapter } from "./RemoteAdapter.ts";

type Local = ReturnType<RemoteAdapter["open"]>;

/**
 * Runs the bridge: connects to the relay as this person's computer (signed
 * in with `token()`), opens a stream on `adapter` for each one a phone
 * opens, and passes messages between them. Each phone's streams are its
 * own; they end when either side closes them or the phone goes.
 */
export const startBridge = (input: {
  readonly relayUrl: string;
  readonly token: () => Promise<string>;
  readonly adapter: RemoteAdapter;
  readonly onStatus?: (status: EndpointStatus) => void;
}) => {
  // Keyed by phone, then by that phone's stream number.
  const phones = new Map<number, Map<number, Local>>();

  const closePhone = (phone: number) => {
    const streams = phones.get(phone);
    phones.delete(phone);
    for (const local of streams?.values() ?? []) local.close();
  };

  const closeAll = () => {
    for (const phone of [...phones.keys()]) closePhone(phone);
  };

  const open = (phone: number, stream: number, path: string) => {
    const streams = phones.get(phone) ?? new Map<number, Local>();
    phones.set(phone, streams);
    if (streams.has(stream)) return;

    const local = input.adapter.open(path, {
      onMessage: (data) => endpoint.send({ t: "data", stream, data, phone }),
      onClose: (reason) => {
        if (!streams.delete(stream)) return;
        endpoint.send(
          reason === undefined
            ? { t: "close", stream, phone }
            : { t: "close", stream, reason, phone },
        );
      },
    });

    streams.set(stream, local);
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
    onEnvelope: (envelope: PhoneEnvelope) => {
      const { phone, stream } = envelope;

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
    },
  });

  return {
    status: endpoint.status,
    stop: () => {
      closeAll();
      endpoint.close();
    },
  };
};
