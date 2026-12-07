import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import {
  RELAY_CONNECT_PATH,
  type RelayControl,
  relayCloseCodes,
} from "@mp-lb/simplcode-remote-protocol";
import { type WebSocket, WebSocketServer } from "ws";
import { createRooms } from "./createRooms.ts";
import { rateLimiter } from "./rateLimiter.ts";
import { defaultRelayLimits, type RelayLimits } from "./RelayLimits.ts";
import type { TokenVerifier } from "./TokenVerifier.ts";

/**
 * The remote-control relay. Each end connects, then signs in with its
 * MAP Lab access token as its first message; the relay joins a person's
 * computer (the bridge) with their phones and passes envelopes between
 * them. Each side hears when the other comes and goes.
 */
export const startRelay = async (input: {
  readonly verifyToken: TokenVerifier;
  readonly port?: number;
  readonly host?: string;
  readonly limits?: Partial<RelayLimits>;
}) => {
  const limits = { ...defaultRelayLimits, ...input.limits };
  const rooms = createRooms(limits);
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

  // Signs a new connection in, then hands it to its room.
  const admit = (socket: WebSocket, role: "bridge" | "phone") => {
    const refuse = (reason: string) =>
      socket.close(relayCloseCodes.unauthorized, reason);

    const timer = setTimeout(
      () => refuse("Didn't sign in"),
      limits.helloTimeoutMs,
    );

    socket.once("message", (data) => {
      clearTimeout(timer);
      let hello: Partial<RelayControl> = {};

      try {
        hello = JSON.parse(data.toString()) as Partial<RelayControl>;
      } catch {
        // Not a hello: refused below.
      }

      if (hello.type !== "hello" || typeof hello.token !== "string")
        return refuse("Expected hello");

      void input.verifyToken(hello.token).then((user) => {
        if (socket.readyState !== socket.OPEN) return;
        if (!user) return refuse("Sign in again");
        if (role === "bridge") rooms.joinBridge(user, socket);
        else if (!rooms.joinPhone(user, socket))
          socket.close(4029, "Too many phones");
      });
    });
  };

  http.on("upgrade", (request: IncomingMessage, stream, head) => {
    const url = new URL(request.url ?? "/", "http://relay");
    const role = url.searchParams.get("role");
    const address = request.socket.remoteAddress ?? "unknown";

    if (
      url.pathname !== RELAY_CONNECT_PATH ||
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
      const limiter = rateLimiter(limits.messagesPerSecond);
      let alive = true;

      socket.on("pong", () => {
        alive = true;
      });

      const heartbeat = setInterval(() => {
        if (!alive) return socket.terminate();
        alive = false;
        socket.ping();
      }, 30_000);

      socket.on("message", () => {
        if (!limiter.allow()) socket.close(4008, "Too many messages");
      });

      socket.on("close", () => {
        clearInterval(heartbeat);
        perAddress.set(address, (perAddress.get(address) ?? 1) - 1);
        if (perAddress.get(address) === 0) perAddress.delete(address);
      });

      admit(socket, role);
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
