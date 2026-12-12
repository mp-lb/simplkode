import type { RemoteStream } from "./openStreams.ts";

type StreamOpener = (
  path: string,
  handlers: {
    readonly onMessage: (data: string) => void;
    readonly onClose: (reason?: string) => void;
  },
) => Promise<RemoteStream | null>;

const event = <T extends object>(type: string, fields: T) =>
  Object.assign(new Event(type), fields);

/**
 * A stand-in for a WebSocket that runs over a remote stream, so clients
 * that dial WebSockets (the sessions and app clients) work through the
 * bridge unchanged. The URL's path picks the stream, such as
 * `remote:/sessions`. It has only what those clients use: `readyState`,
 * `binaryType`, `send`, `close` and open, message, close and error events.
 */
export class RemoteWebSocket extends EventTarget {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  readyState = RemoteWebSocket.CONNECTING;
  binaryType = "arraybuffer";
  readonly url: string;
  #stream: RemoteStream | null = null;

  constructor(url: string, open: StreamOpener) {
    super();
    this.url = url;

    // Like a real WebSocket, it opens (or fails) after the constructor returns.
    void open(new URL(url).pathname, {
      onMessage: (data) => {
        if (this.readyState === RemoteWebSocket.OPEN)
          this.dispatchEvent(event("message", { data }));
      },
      onClose: (reason) => this.#closed(1006, reason ?? ""),
    }).then((stream) => {
      if (this.readyState !== RemoteWebSocket.CONNECTING) {
        stream?.close();
        return;
      }

      if (!stream) {
        this.dispatchEvent(new Event("error"));
        this.#closed(1006, "Not connected to the computer");
        return;
      }

      this.#stream = stream;
      this.readyState = RemoteWebSocket.OPEN;
      this.dispatchEvent(new Event("open"));
    });
  }

  send(data: string | ArrayBufferLike | ArrayBufferView): void {
    if (this.readyState !== RemoteWebSocket.OPEN) return;
    this.#stream?.send(
      typeof data === "string"
        ? data
        : new TextDecoder().decode(
            ArrayBuffer.isView(data) ? data : new Uint8Array(data),
          ),
    );
  }

  close(code = 1000, reason = ""): void {
    if (this.readyState >= RemoteWebSocket.CLOSING) return;
    this.#stream?.close();
    this.#closed(code, reason);
  }

  #closed(code: number, reason: string) {
    if (this.readyState === RemoteWebSocket.CLOSED) return;
    this.readyState = RemoteWebSocket.CLOSED;
    this.dispatchEvent(
      event("close", { code, reason, wasClean: code === 1000 }),
    );
  }
}

/**
 * A WebSocket constructor for clients that should reach the computer through
 * the bridge: each socket opens a stream on `streams` once `connected()`
 * says the bridge is there, and fails (so the client retries) if it says
 * it isn't. Waiting there, rather than failing at once, saves the clients
 * backing off while the phone is still reaching the relay.
 */
export const remoteWebSocketConstructor =
  (
    streams: {
      readonly open: (
        path: string,
        handlers: Parameters<StreamOpener>[1],
      ) => RemoteStream | null;
    },
    connected: () => Promise<boolean>,
  ) =>
  (url: string): WebSocket =>
    new RemoteWebSocket(url, async (path, handlers) =>
      (await connected()) ? streams.open(path, handlers) : null,
    ) as unknown as WebSocket;
