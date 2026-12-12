import {
  API_VERSION,
  CAPABILITIES,
  MIN_API_VERSION,
  SERVER_DESCRIPTOR_PATH,
  type ServerDescriptor,
  sessionsSocketUrl,
} from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import type { RemoteAdapter } from "./RemoteAdapter.ts";

/** The server's sockets a phone may reach: the sessions interface and the app's calls. */
const REMOTE_PATHS = ["/sessions", "/app"];

/**
 * Connects the phone's streams to simplkode's local server: each stream on
 * an allowed path becomes that WebSocket, signed in like the app window
 * (a fresh ticket from `bearerToken`). Messages sent before it opens wait.
 * The descriptor's stream is answered here: one message, then it closes.
 */
export const simplkodeAdapter = (server: {
  readonly httpBaseUrl: string;
  readonly bearerToken: () => Promise<string>;
  /** This simplkode release, for the descriptor. */
  readonly appVersion: string;
}): RemoteAdapter => ({
  open: (path, { onMessage, onClose }) => {
    let socket: WebSocket | null = null;
    let ended = false;
    const waiting: Array<string> = [];

    const end = (reason?: string) => {
      if (ended) return;
      ended = true;
      onClose(reason);
    };

    if (path === SERVER_DESCRIPTOR_PATH) {
      const descriptor: ServerDescriptor = {
        apiVersion: API_VERSION,
        minApiVersion: MIN_API_VERSION,
        capabilities: CAPABILITIES,
        appVersion: server.appVersion,
      };

      queueMicrotask(() => {
        onMessage(JSON.stringify(descriptor));
        end();
      });

      return { send: () => {}, close: () => (ended = true) };
    }

    if (!REMOTE_PATHS.includes(path)) {
      queueMicrotask(() => end(`${path} isn't available remotely`));

      return { send: () => {}, close: () => {} };
    }

    Effect.runPromise(
      sessionsSocketUrl({
        httpBaseUrl: server.httpBaseUrl,
        bearerToken: Effect.promise(server.bearerToken),
        path,
      }),
    ).then(
      (url) => {
        if (ended) return;
        const current = new WebSocket(url);
        current.binaryType = "arraybuffer";
        socket = current;
        current.addEventListener("open", () => {
          for (const data of waiting.splice(0)) current.send(data);
        });

        current.addEventListener("message", (event: MessageEvent<unknown>) =>
          onMessage(
            typeof event.data === "string"
              ? event.data
              : new TextDecoder().decode(event.data as ArrayBuffer),
          ),
        );

        current.addEventListener("close", (event) =>
          end(event.reason || undefined),
        );
      },
      (error: unknown) =>
        end(error instanceof Error ? error.message : String(error)),
    );

    return {
      send: (data) => {
        if (socket?.readyState === WebSocket.OPEN) socket.send(data);
        else waiting.push(data);
      },
      close: () => {
        ended = true;
        socket?.close();
      },
    };
  },
});
