/**
 * What the two ends say to each other, encrypted. The phone opens streams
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

const isStream = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

/** The envelope in a decrypted message, or null if it isn't one. */
export const parseEnvelope = (text: string): Envelope | null => {
  let value: unknown;

  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }

  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  if (!isStream(record.stream)) return null;

  switch (record.t) {
    case "open":
      return typeof record.path === "string" && record.path.startsWith("/")
        ? { t: "open", stream: record.stream, path: record.path }
        : null;
    case "data":
      return typeof record.data === "string"
        ? { t: "data", stream: record.stream, data: record.data }
        : null;
    case "close":
      return typeof record.reason === "string"
        ? { t: "close", stream: record.stream, reason: record.reason }
        : { t: "close", stream: record.stream };
    default:
      return null;
  }
};
