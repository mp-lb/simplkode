import { type Cloud, syncRequest } from "./cloud.ts";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import {
  type Device,
  FLEET_CONNECT_PATH,
  parseDevice,
  RELAY_CONNECT_PATH,
  type RelayControl,
  relayCloseCodes,
} from "@mp-lb/simplkode-remote-protocol";
import { type WebSocket, WebSocketServer } from "ws";
import { createFleetRooms } from "./createFleetRooms.ts";
import { createRooms } from "./createRooms.ts";
import { rateLimiter } from "./rateLimiter.ts";
import type { RelayEvent } from "./RelayEvent.ts";
import { defaultRelayLimits, type RelayLimits } from "./RelayLimits.ts";
import type { TokenVerifier } from "./TokenVerifier.ts";

/**
 * The relay. Each end connects, then signs in with its MAP Lab access
 * token as its first message. On `/v2/connect` it's a device of the fleet:
 * the relay joins it with the account's other devices and passes messages
 * between them by device id. On `/v1/connect` (remote control before the
 * fleet) it's a computer's bridge or a phone, joined one bridge to many
 * phones.
 */
export const startRelay = async (input: {
  readonly cloud?: Cloud;
  readonly verifyToken: TokenVerifier;
  readonly port?: number;
  readonly host?: string;
  readonly limits?: Partial<RelayLimits>;
  readonly log?: (event: RelayEvent) => void;
}) => {
  const log = input.log ?? (() => {});
  const limits = { ...defaultRelayLimits, ...input.limits };
  const rooms = createRooms(limits);
  const fleet = createFleetRooms(limits);
  const perAddress = new Map<string, number>();

  const http = createServer((request, response) => {
    if (request.url === "/v1/settings") {
      void syncRequest(request, response, input.verifyToken, input.cloud);
      return;
    }

    if (request.url === "/health/settings" && input.cloud) {
      void input.cloud.ready().then(
        () => response.writeHead(204).end(),
        () => response.writeHead(503).end(),
      );

      return;
    }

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
  const admit = (
    socket: WebSocket,
    role: Role,
    onUser: (user: string) => void,
  ) => {
    const refuse = (reason: string) =>
      socket.close(relayCloseCodes.unauthorized, reason);

    const timer = setTimeout(
      () => refuse("Didn't sign in"),
      limits.helloTimeoutMs,
    );

    socket.once("message", (data) => {
      clearTimeout(timer);
      let hello: Partial<RelayControl> & { device?: unknown } = {};

      try {
        hello = JSON.parse(data.toString()) as typeof hello;
      } catch {
        // Not a hello: refused below.
      }

      if (hello.type !== "hello" || typeof hello.token !== "string")
        return refuse("Expected hello");

      const device: Device | null =
        role === "device" ? parseDevice(hello.device) : null;

      if (role === "device" && !device) return refuse("Expected a device");

      void input.verifyToken(hello.token).then((user) => {
        if (socket.readyState !== socket.OPEN) return;
        if (!user) return refuse("Sign in again");
        onUser(user);
        log({ event: "joined", role, user });
        if (device) {
          if (!fleet.join(user, device, socket))
            socket.close(4029, "Too many devices");
          else if (input.cloud) {
            // A database outage must never block remote control.
            void input.cloud
              .remember(user, device, limits.devicesPerUser)
              .then((entries) => fleet.restore(user, entries))
              .catch(() => console.warn("Could not remember fleet clients"));
          }
        } else if (role === "bridge") rooms.joinBridge(user, socket);
        else if (!rooms.joinPhone(user, socket))
          socket.close(4029, "Too many phones");
      });
    });
  };

  http.on("upgrade", (request: IncomingMessage, stream, head) => {
    const url = new URL(request.url ?? "/", "http://relay");
    const role = roleOf(url);
    const address = request.socket.remoteAddress ?? "unknown";

    if (
      role === null ||
      (perAddress.get(address) ?? 0) >= limits.connectionsPerAddress
    ) {
      stream.end(
        "HTTP/1.1 400 Bad Request\r\nConnection: close\r\nContent-Length: 0\r\n\r\n",
      );

      return;
    }

    sockets.handleUpgrade(request, stream, head, (socket) => {
      perAddress.set(address, (perAddress.get(address) ?? 0) + 1);

      const limiter = rateLimiter(
        role !== "phone"
          ? limits.bridgeMessagesPerSecond
          : limits.phoneMessagesPerSecond,
      );

      const opened = Date.now();
      let user: string | null = null;
      let messages = 0;
      let throttled = 0;
      let paused = false;
      let alive = true;

      socket.on("pong", () => {
        alive = true;
      });

      const heartbeat = setInterval(() => {
        if (!alive) return socket.terminate();
        alive = false;
        socket.ping();
      }, 30_000);

      // Too fast: stop reading until the next second, instead of dropping
      // it (which would end every stream the phones have open).
      socket.on("message", () => {
        messages++;
        if (limiter.allow() || paused) return;
        paused = true;
        throttled++;
        socket.pause();

        setTimeout(() => {
          paused = false;
          socket.resume();
        }, limiter.waitMs());
      });

      socket.on("close", (code, reason) => {
        log({
          event: "closed",
          role,
          user,
          code,
          reason: reason.toString(),
          seconds: Math.round((Date.now() - opened) / 1000),
          messages,
          throttled,
        });

        clearInterval(heartbeat);
        perAddress.set(address, (perAddress.get(address) ?? 1) - 1);
        if (perAddress.get(address) === 0) perAddress.delete(address);
      });

      admit(socket, role, (signedIn) => (user = signedIn));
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

/** What a connection is: a fleet device (v2), or a bridge or phone (v1). */
type Role = "device" | "bridge" | "phone";

const roleOf = (url: URL): Role | null => {
  if (url.pathname === FLEET_CONNECT_PATH) return "device";
  const role = url.searchParams.get("role");
  return url.pathname === RELAY_CONNECT_PATH &&
    (role === "bridge" || role === "phone")
    ? role
    : null;
};
