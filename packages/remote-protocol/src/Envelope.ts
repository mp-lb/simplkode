/**
 * What the two ends say to each other, inside sealed messages (see
 * `SecureMessage`), so the relay never sees them. The phone opens streams
 * to paths on Simplcode's server (such as `/sessions`), each like a
 * WebSocket the bridge opens locally, and messages flow on them both ways.
 */
export type Envelope =
  /** Phone to bridge: open stream `stream` to `path`. */
  | { readonly t: "open"; readonly stream: number; readonly path: string }
  /** Either way: a message on a stream. */
  | { readonly t: "data"; readonly stream: number; readonly data: string }
  /** Either way: the stream is closed, or couldn't open. */
  | { readonly t: "close"; readonly stream: number; readonly reason?: string };
