/**
 * What the two ends say to each other through the relay. The phone opens
 * streams to paths on Simplcode's server (such as `/sessions`), each like a
 * WebSocket the bridge opens locally, and messages flow on them both ways.
 * Between the relay and the bridge, each also names its `phone`, as one
 * computer can serve several at once.
 */
export type Envelope =
  /** Phone to bridge: open stream `stream` to `path`. */
  | { readonly t: "open"; readonly stream: number; readonly path: string }
  /** Either way: a message on a stream. */
  | { readonly t: "data"; readonly stream: number; readonly data: string }
  /** Either way: the stream is closed, or couldn't open. */
  | { readonly t: "close"; readonly stream: number; readonly reason?: string };

/** An envelope between the relay and the bridge: which phone it's to or from. */
export type PhoneEnvelope = Envelope & { readonly phone: number };
