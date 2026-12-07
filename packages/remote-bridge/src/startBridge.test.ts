import {
  connectSecurePhone,
  type PairingStore,
  type StoredPairing,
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

const PIN = "123456";

// Tokens are "token-<user>"; anything else is refused.
const relay = async () => {
  const started = await startRelay({
    verifyToken: async (token) =>
      token.startsWith("token-") ? token.slice(6) : null,
  });

  cleanups.push(() => started.stop());
  return started;
};

const memoryPairing = () => {
  let tries = 0;
  const secrets = new Map<string, Uint8Array>();

  const store: PairingStore = {
    pin: () => PIN,
    tries: () => tries,
    setTries: (next) => (tries = next),
    secretOf: (device) => secrets.get(device) ?? null,
    addPhone: ({ device, secret }) => secrets.set(device, secret),
  };

  return { store, secrets };
};

const bridge = (relayUrl: string, user = "ada", pairing = memoryPairing()) => {
  const started = startBridge({
    relayUrl,
    token: async () => `token-${user}`,
    adapter: echoAdapter,
    pairing: pairing.store,
  });

  cleanups.push(() => started.stop());
  return { ...started, pairing };
};

// A phone that pairs with the PIN whenever it's asked for it.
const phone = (relayUrl: string, token = "token-ada") => {
  let stored: StoredPairing | null = null;

  const device = connectSecurePhone({
    relayUrl,
    token: async () => token,
    pairing: { read: () => stored, write: (next) => (stored = next) },
    deviceName: "Test phone",
    onChange: () => {
      const security = device?.security();
      if (security?.step === "needsPin" && security.problem === null)
        device.pair(PIN);
    },
  });

  cleanups.push(() => device.close());

  return {
    ...device,
    secure: () => device.security().step === "secure",
    paired: () => stored,
  };
};

const echo = (device: ReturnType<typeof phone>, path: string) => {
  const received: Array<string> = [];

  const stream = device.streams.open(path, {
    onMessage: (data) => received.push(data),
    onClose: () => {},
  });

  return { stream, received };
};

describe("remote control through the relay", () => {
  it("pairs each phone, and passes their streams through encrypted", async () => {
    const { url } = await relay();
    const computer = bridge(url);
    const first = phone(url);
    const second = phone(url);
    await until(() => first.secure() && second.secure());
    expect(computer.pairing.secrets.size).toBe(2);

    // Both phones use stream 1; the bridge keeps them apart.
    const a = echo(first, "/sessions");
    const b = echo(second, "/sessions");
    a.stream.send("hello");
    b.stream.send("world");
    await until(() => a.received.length === 1 && b.received.length === 1);

    expect(a.received).toEqual(["hello"]);
    expect(b.received).toEqual(["world"]);
  });

  it("waits for the computer, and ends streams when it goes", async () => {
    const { url } = await relay();
    const device = phone(url);
    await until(() => device.status() === "waiting");

    const computer = bridge(url);
    await until(() => device.secure());
    let closed: string | undefined;
    device.streams.open("/app", {
      onMessage: () => {},
      onClose: (reason) => (closed = reason),
    });

    computer.stop();
    await until(() => device.status() === "waiting");
    expect(closed).toBe("Not connected securely");
  });

  it("asks a removed phone to pair again", async () => {
    const { url } = await relay();
    const computer = bridge(url);
    const device = phone(url);
    await until(() => device.secure());

    const paired = device.paired()!;
    computer.pairing.secrets.delete(paired.device);
    computer.revoke(paired.device);
    await until(() => device.security().step === "needsPin");
    expect(device.security()).toEqual({
      step: "needsPin",
      problem: "unknownPhone",
    });

    expect(device.paired()).toBeNull();
  });

  it("doesn't connect different people", async () => {
    const { url } = await relay();
    bridge(url, "bob");
    const device = phone(url);
    await until(() => device.status() === "waiting");
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(device.status()).toBe("waiting");
  });

  it("stops for good when its token is refused", async () => {
    const { url } = await relay();
    const device = phone(url, "forged");
    await until(() => device.status() === "unauthorized");
  });

  it("stops the older of two computers instead of taking turns", async () => {
    const { url } = await relay();
    const older = bridge(url);
    await until(() => older.status() === "waiting");
    const newer = bridge(url);

    await until(() => older.status() === "replaced");
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(older.status()).toBe("replaced");
    expect(newer.status()).toBe("waiting");
  });
});
