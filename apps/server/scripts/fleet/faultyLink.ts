// simplkode dev tool (not from T3 Code).
import { createServer, request as forward } from "node:http";
import type { AddressInfo } from "node:net";
import { type RawData, WebSocket, WebSocketServer } from "ws";

/** Which way a message is going: from the device to the relay, or back. */
export type Direction = "toRelay" | "fromRelay";

/** What a link does to its device: cut its connection, or take it offline. */
export type LinkFault = "cut" | "offline";

const messageKind = (data: RawData): string | null => {
  try {
    const value = JSON.parse(data.toString()) as Record<string, unknown>;
    const kind = value.t ?? value.type;
    return typeof kind === "string" ? kind : null;
  } catch {
    return null;
  }
};

// Codes a proxy may pass on; anything else (1005, 1006) can't be sent.
const sendable = (code: number) =>
  code === 1000 || code === 1001 || (code >= 3000 && code <= 4999);

/**
 * One device's link to the relay, as a proxy it connects to instead of the
 * relay itself, so a scenario can break it: cut the connection (the device
 * reconnects), take the device offline (refused until back online), delay
 * messages, hold them (a dead socket that never closes), or fail when a
 * given message passes.
 */
export const faultyLink = async (relayPort: () => number) => {
  const pairs = new Set<{ device: WebSocket; relay: WebSocket }>();
  let offline = false;
  let delayMs = 0;
  let holding = false;
  const held: Array<() => void> = [];
  const triggers: Array<{
    direction: Direction;
    kind: string;
    remaining: number;
    fault: LinkFault;
  }> = [];

  const cut = () => {
    for (const pair of pairs) {
      pair.device.terminate();
      pair.relay.terminate();
    }
    pairs.clear();
  };

  const fail = (fault: LinkFault) => {
    if (fault === "offline") offline = true;
    cut();
  };

  // Runs a message's delivery after any delay, or holds it.
  const deliver = (send: () => void) => {
    if (holding) return void held.push(send);
    if (delayMs === 0) return send();
    setTimeout(send, delayMs);
  };

  const pass = (direction: Direction, data: RawData, to: WebSocket) => {
    const kind = messageKind(data);
    const text = data.toString();
    deliver(() => {
      if (to.readyState === WebSocket.OPEN) to.send(text);
    });

    const trigger = triggers.find(
      (one) => one.direction === direction && one.kind === kind,
    );
    if (trigger && --trigger.remaining === 0) {
      triggers.splice(triggers.indexOf(trigger), 1);
      // After this message is on its way, as a real drop would be.
      setTimeout(() => fail(trigger.fault), delayMs + 5);
    }
  };

  const http = createServer((req, res) => {
    if (offline || req.url !== "/v1/settings") return res.writeHead(503).end();
    const call = forward(
      {
        host: "127.0.0.1",
        port: relayPort(),
        path: req.url,
        method: "POST",
        headers: req.headers,
      },
      (response) => {
        res.writeHead(response.statusCode ?? 500);
        response.pipe(res);
      },
    );
    call.on("error", () => res.destroy());
    req.pipe(call);
  });
  const sockets = new WebSocketServer({ server: http });

  sockets.on("connection", (device, request) => {
    if (offline) return device.terminate();
    const relay = new WebSocket(`ws://127.0.0.1:${relayPort()}${request.url}`);
    const pair = { device, relay };
    pairs.add(pair);
    const early: Array<RawData> = [];

    relay.on("open", () => {
      for (const data of early.splice(0)) pass("toRelay", data, relay);
    });
    relay.on("message", (data) => pass("fromRelay", data, device));
    device.on("message", (data) => {
      if (relay.readyState === WebSocket.OPEN) pass("toRelay", data, relay);
      else early.push(data);
    });

    const close = (other: WebSocket) => (code: number, reason: Buffer) => {
      pairs.delete(pair);
      if (other.readyState !== WebSocket.OPEN) return other.terminate();
      if (sendable(code)) other.close(code, reason.toString());
      else other.terminate();
    };
    relay.on("close", close(device));
    device.on("close", close(relay));
    relay.on("error", () => device.terminate());
    device.on("error", () => relay.terminate());
  });

  await new Promise<void>((resolve) => http.listen(0, "127.0.0.1", resolve));
  const { port } = http.address() as AddressInfo;

  return {
    /** Where the device connects instead of the relay. */
    url: `ws://127.0.0.1:${port}`,
    /** Ends the device's connection; it reconnects on its own. */
    cut,
    /** Refuses the device until `online`, ending its connection now. */
    offline: () => fail("offline"),
    online: () => {
      offline = false;
    },
    /** Delays every message both ways by `ms` from now on. */
    delay: (ms: number) => {
      delayMs = ms;
    },
    /** Stops delivering messages, without closing: a socket gone dead. */
    hold: () => {
      holding = true;
    },
    /** Delivers what was held, and everything after. */
    release: () => {
      holding = false;
      for (const send of held.splice(0)) send();
    },
    /** Fails with `fault` right after the `count`th message of `kind` passes. */
    failAfter: (input: {
      readonly direction: Direction;
      readonly kind: string;
      readonly count?: number;
      readonly fault: LinkFault;
    }) => {
      triggers.push({ ...input, remaining: input.count ?? 1 });
    },
    stop: () =>
      new Promise<void>((resolve) => {
        cut();
        for (const socket of sockets.clients) socket.terminate();
        http.close(() => resolve());
      }),
  };
};

export type FaultyLink = Awaited<ReturnType<typeof faultyLink>>;
