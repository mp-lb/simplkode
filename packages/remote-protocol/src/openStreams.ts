import type { Envelope } from "./Envelope.ts";

/** A stream the phone opened through the bridge, used like a WebSocket. */
export interface RemoteStream {
  readonly send: (data: string) => void;
  readonly close: () => void;
}

/**
 * The phone's side of streams: opens numbered streams to paths and routes
 * the bridge's messages to them. Feed it every envelope from the endpoint,
 * and call `dropAll` when the connection to the bridge is lost.
 */
export const openStreams = (send: (envelope: Envelope) => void) => {
  let next = 1;

  const streams = new Map<
    number,
    {
      readonly onMessage: (data: string) => void;
      readonly onClose: (reason?: string) => void;
    }
  >();

  const end = (stream: number, reason?: string) => {
    const handlers = streams.get(stream);
    if (!handlers) return;
    streams.delete(stream);
    handlers.onClose(reason);
  };

  return {
    /** Opens a stream to `path` on the computer's simplkode server. */
    open: (
      path: string,
      handlers: {
        readonly onMessage: (data: string) => void;
        readonly onClose: (reason?: string) => void;
      },
    ): RemoteStream => {
      const stream = next++;
      streams.set(stream, handlers);
      send({ t: "open", stream, path });

      return {
        send: (data) => {
          if (streams.has(stream)) send({ t: "data", stream, data });
        },
        close: () => {
          if (!streams.has(stream)) return;
          streams.delete(stream);
          send({ t: "close", stream });
        },
      };
    },
    receive: (envelope: Envelope) => {
      if (envelope.t === "data")
        streams.get(envelope.stream)?.onMessage(envelope.data);
      else if (envelope.t === "close") end(envelope.stream, envelope.reason);
    },
    dropAll: (reason: string) => {
      for (const stream of [...streams.keys()]) end(stream, reason);
    },
  };
};
