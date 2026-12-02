import {
  connectEndpoint,
  type EndpointStatus,
  newPairing,
  openStreams,
  type RemotePairing,
} from "@mp-lb/simplcode-remote-protocol";
import { startRelay } from "@mp-lb/simplcode-remote-relay";
import { afterEach, describe, expect, it } from "vitest";
import { echoAdapter } from "./echoAdapter.ts";
import { startBridge } from "./startBridge.ts";

const cleanups: Array<() => unknown> = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

const until = async (check: () => boolean, ms = 3000) => {
  const start = Date.now();

  while (!check()) {
    if (Date.now() - start > ms) throw new Error("Timed out");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
};

const phone = (pairing: RemotePairing) => {
  let status: EndpointStatus = "connecting";
  const streams = openStreams((envelope) => endpoint.send(envelope));

  const endpoint = connectEndpoint({
    pairing,
    role: "phone",
    onEnvelope: (envelope) => streams.receive(envelope),
    onStatus: (next) => {
      status = next;
      if (next !== "connected") streams.dropAll("Lost the computer");
    },
  });

  cleanups.push(() => endpoint.close());

  return { streams, status: () => status, endpoint };
};

describe("remote control through the relay", () => {
  it("passes a phone's stream through the bridge and back", async () => {
    const relay = await startRelay({});
    cleanups.push(() => relay.stop());
    const pairing = newPairing(relay.url);
    const bridge = startBridge({ pairing, adapter: echoAdapter });
    cleanups.push(() => bridge.stop());
    const device = phone(pairing);
    await until(() => device.status() === "connected");

    const received: Array<string> = [];

    const stream = device.streams.open("/sessions", {
      onMessage: (data) => received.push(data),
      onClose: () => {},
    });

    stream.send("hello");
    stream.send("world");
    await until(() => received.length === 2);

    expect(received).toEqual(["hello", "world"]);
  });

  it("waits for the other end, and ends streams when it goes", async () => {
    const relay = await startRelay({});
    cleanups.push(() => relay.stop());
    const pairing = newPairing(relay.url);
    const device = phone(pairing);
    await until(() => device.status() === "waiting");

    const bridge = startBridge({ pairing, adapter: echoAdapter });
    await until(() => device.status() === "connected");
    let closed: string | undefined;
    device.streams.open("/app", {
      onMessage: () => {},
      onClose: (reason) => (closed = reason),
    });

    bridge.stop();
    await until(() => device.status() === "waiting");
    expect(closed).toBe("Lost the computer");
  });

  it("doesn't connect ends with different keys", async () => {
    const relay = await startRelay({});
    cleanups.push(() => relay.stop());

    const bridge = startBridge({
      pairing: newPairing(relay.url),
      adapter: echoAdapter,
    });

    cleanups.push(() => bridge.stop());
    const device = phone(newPairing(relay.url));
    await until(() => device.status() === "waiting");
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(device.status()).toBe("waiting");
  });

  it("stops the older of two bridges on one pairing instead of taking turns", async () => {
    const relay = await startRelay({});
    cleanups.push(() => relay.stop());
    const pairing = newPairing(relay.url);
    const older = startBridge({ pairing, adapter: echoAdapter });
    cleanups.push(() => older.stop());
    await until(() => older.status() === "waiting");
    const newer = startBridge({ pairing, adapter: echoAdapter });
    cleanups.push(() => newer.stop());

    await until(() => older.status() === "replaced");
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(older.status()).toBe("replaced");
    expect(newer.status()).toBe("waiting");
  });
});
