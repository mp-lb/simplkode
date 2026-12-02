import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import {
  isChannel,
  otherRole,
  RELAY_CONNECT_PATH,
  type RelayControl,
  REPLACED_CLOSE_CODE,
  type RemoteRole,
} from "@mp-lb/simplcode-remote-protocol";
import { type RawData, type WebSocket, WebSocketServer } from "ws";

/** Limits that keep one channel or address from hogging the relay. */
export interface RelayLimits {
  /** Largest message, in bytes. */
  readonly maxMessageBytes: number;
  /** Messages one connection may send per second. */
  readonly messagesPerSecond: number;
  /** Connections one address may hold at once. */
  readonly connectionsPerAddress: number;
}

const defaultLimits: RelayLimits = {
  maxMessageBytes: 1024 * 1024,
  messagesPerSecond: 200,
  connectionsPerAddress: 20,
};

/**
 * The remote-control relay: joins a bridge and a phone that connect on the
 * same channel and passes their sealed messages between them, unread. Each
 * end hears when the other comes and goes. A new connection for a role
 * replaces the old one, so a reconnecting phone takes over its channel.
 */
export const startRelay = async (input: {
  readonly port?: number;
  readonly host?: string;
  readonly limits?: Partial<RelayLimits>;
}) => {
  const limits = { ...defaultLimits, ...input.limits };
  const channels = new Map<string, Partial<Record<RemoteRole, WebSocket>>>();
  const perAddress = new Map<string, number>();

  const http = createServer((request, response) => {
    if (request.url === "/health") {
      response.writeHead(200, { "content-type": "text/plain" }).end("ok");
      return;
    }

    response.writeHead(404).end();
  });

  const sockets = new WebSocketServer({
    noServer: true,
    maxPayload: limits.maxMessageBytes,
  });

  const control = (socket: WebSocket | undefined, message: RelayControl) => {
    if (socket && socket.readyState === socket.OPEN)
      socket.send(JSON.stringify(message));
  };

  http.on("upgrade", (request: IncomingMessage, stream, head) => {
    const url = new URL(request.url ?? "/", "http://relay");
    const channel = url.searchParams.get("channel") ?? "";
    const role = url.searchParams.get("role");
    const address = request.socket.remoteAddress ?? "unknown";

    if (
      url.pathname !== RELAY_CONNECT_PATH ||
      !isChannel(channel) ||
      (role !== "bridge" && role !== "phone") ||
      (perAddress.get(address) ?? 0) >= limits.connectionsPerAddress
    ) {
      stream.end(
        "HTTP/1.1 400 Bad Request\r\nConnection: close\r\nContent-Length: 0\r\n\r\n",
      );

      return;
    }

    sockets.handleUpgrade(request, stream, head, (socket) => {
      perAddress.set(address, (perAddress.get(address) ?? 0) + 1);
      const ends = channels.get(channel) ?? {};
      channels.set(channel, ends);
      ends[role]?.close(REPLACED_CLOSE_CODE, "Replaced by a newer connection");
      ends[role] = socket;
      const peer = () => ends[otherRole(role)];
      control(socket, { type: "peer", present: peer() !== undefined });
      control(peer(), { type: "peer", present: true });

      let windowStart = Date.now();
      let inWindow = 0;
      let alive = true;
      socket.on("pong", () => {
        alive = true;
      });

      const heartbeat = setInterval(() => {
        if (!alive) return socket.terminate();
        alive = false;
        socket.ping();
      }, 30_000);

      socket.on("message", (data: RawData, isBinary: boolean) => {
        const now = Date.now();

        if (now - windowStart >= 1000) {
          windowStart = now;
          inWindow = 0;
        }

        if (++inWindow > limits.messagesPerSecond) {
          socket.close(4008, "Too many messages");
          return;
        }

        // Only sealed (binary) messages pass; the ends send nothing else.
        const target = peer();
        if (isBinary && target && target.readyState === target.OPEN)
          target.send(data, { binary: true });
      });

      socket.on("close", () => {
        clearInterval(heartbeat);
        perAddress.set(address, (perAddress.get(address) ?? 1) - 1);
        if (perAddress.get(address) === 0) perAddress.delete(address);
        if (ends[role] !== socket) return;
        delete ends[role];
        control(peer(), { type: "peer", present: false });
        if (!ends.bridge && !ends.phone) channels.delete(channel);
      });
    });
  });

  await new Promise<void>((resolve) =>
    http.listen(input.port ?? 0, input.host ?? "127.0.0.1", resolve),
  );

  const { port } = http.address() as AddressInfo;

  return {
    port,
    url: `ws://${input.host ?? "127.0.0.1"}:${port}`,
    stop: () =>
      new Promise<void>((resolve) => {
        for (const socket of sockets.clients) socket.terminate();
        http.close(() => resolve());
      }),
  };
};
