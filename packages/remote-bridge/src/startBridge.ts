import {
  connectEndpoint,
  type EndpointStatus,
  type Envelope,
  type RemotePairing,
} from "@mp-lb/simplcode-remote-protocol";
import type { RemoteAdapter } from "./RemoteAdapter.ts";

/**
 * Runs the bridge for a pairing: connects to the relay as the bridge, opens
 * a stream on `adapter` for each one the phone opens, and passes messages
 * between them. Streams end when either side closes them or the phone goes.
 */
export const startBridge = (input: {
  readonly pairing: RemotePairing;
  readonly adapter: RemoteAdapter;
  readonly onStatus?: (status: EndpointStatus) => void;
}) => {
  const streams = new Map<number, ReturnType<RemoteAdapter["open"]>>();

  const closeAll = () => {
    for (const [stream, local] of [...streams]) {
      streams.delete(stream);
      local.close();
    }
  };

  const endpoint = connectEndpoint({
    pairing: input.pairing,
    role: "bridge",
    onStatus: (status) => {
      if (status !== "connected") closeAll();
      input.onStatus?.(status);
    },
    onEnvelope: (envelope: Envelope) => {
      switch (envelope.t) {
        case "open": {
          if (streams.has(envelope.stream)) return;
          const { stream } = envelope;

          const local = input.adapter.open(envelope.path, {
            onMessage: (data) => endpoint.send({ t: "data", stream, data }),
            onClose: (reason) => {
              if (!streams.delete(stream)) return;
              endpoint.send(
                reason === undefined
                  ? { t: "close", stream }
                  : { t: "close", stream, reason },
              );
            },
          });

          streams.set(stream, local);
          return;
        }

        case "data":
          streams.get(envelope.stream)?.send(envelope.data);
          return;

        case "close": {
          const local = streams.get(envelope.stream);
          streams.delete(envelope.stream);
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
