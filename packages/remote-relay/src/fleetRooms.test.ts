import {
  connectDevice,
  type FleetDirection,
  type ListedDevice,
  type SecureMessage,
} from "@mp-lb/simplkode-remote-protocol";
import { afterEach, describe, expect, it } from "vitest";
import { startRelay } from "./startRelay.ts";

const cleanups: Array<() => unknown> = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

const verifyToken = async (token: string) =>
  token.startsWith("token-") ? token.slice(6) : null;

const until = async (check: () => boolean, ms = 3000) => {
  const start = Date.now();

  while (!check()) {
    if (Date.now() - start > ms) throw new Error("Timed out");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
};

const relay = async () => {
  const started = await startRelay({ verifyToken });
  cleanups.push(() => started.stop());
  return started;
};

// A device that records what it hears.
const device = (
  relayUrl: string,
  id: string,
  options: { readonly account?: string; readonly serves?: boolean } = {},
) => {
  const received: Array<{
    from: string;
    message: SecureMessage;
    dir: FleetDirection;
  }> = [];

  let devices: ReadonlyArray<ListedDevice> = [];

  const link = connectDevice({
    relayUrl,
    token: async () => `token-${options.account ?? "ada"}`,
    device: {
      id,
      name: `Device ${id}`,
      serves: options.serves ?? true,
      key: `key-${id}`,
    },
    onMessage: (from, message, dir) => received.push({ from, message, dir }),
    onDevices: (next) => (devices = next),
  });

  cleanups.push(() => link.close());
  return { link, received, devices: () => devices };
};

const online = (devices: ReadonlyArray<ListedDevice>) =>
  devices
    .filter((one) => one.online)
    .map((one) => one.id)
    .toSorted();

describe("the fleet's rooms (v2)", () => {
  it("lists every device on the account, several computers included", async () => {
    const { url } = await relay();
    const laptop = device(url, "laptop");
    const desktop = device(url, "desktop");
    const phone = device(url, "phone", { serves: false });
    await until(() => online(phone.devices()).length === 3);
    expect(online(laptop.devices())).toEqual(["desktop", "laptop", "phone"]);
    expect(desktop.link.status()).toBe("connected");
    expect(phone.devices().find((one) => one.id === "laptop")).toMatchObject({
      name: "Device laptop",
      serves: true,
      key: "key-laptop",
    });
  });

  it("routes a message to the device it names, from the sender", async () => {
    const { url } = await relay();
    const laptop = device(url, "laptop");
    const desktop = device(url, "desktop");
    const phone = device(url, "phone", { serves: false });
    await until(() => online(phone.devices()).length === 3);
    phone.link.send("desktop", { t: "sealed", box: "hello" }, "toComputer");
    await until(() => desktop.received.length === 1);
    expect(desktop.received[0]).toEqual({
      from: "phone",
      message: { t: "sealed", box: "hello" },
      dir: "toComputer",
    });

    expect(laptop.received).toEqual([]);
  });

  it("keeps a device that went, with when it was last seen", async () => {
    const { url } = await relay();
    const laptop = device(url, "laptop");
    const phone = device(url, "phone", { serves: false });
    await until(() => online(phone.devices()).length === 2);
    laptop.link.close();
    await until(() => online(phone.devices()).length === 1);
    const gone = phone.devices().find((one) => one.id === "laptop");
    expect(gone?.online).toBe(false);
    expect(gone?.lastSeen).toBeGreaterThan(Date.now() - 5000);
  });

  it("replaces an older connection of the same device", async () => {
    const { url } = await relay();
    const first = device(url, "laptop");
    await until(() => first.link.status() === "connected");
    const second = device(url, "laptop");
    await until(() => first.link.status() === "replaced");
    expect(second.link.status()).toBe("connected");
  });

  it("keeps accounts apart", async () => {
    const { url } = await relay();
    const mine = device(url, "laptop");
    const theirs = device(url, "phone", { account: "bob", serves: false });
    await until(() => theirs.link.status() === "connected");
    await until(() => mine.link.status() === "connected");
    theirs.link.send("laptop", { t: "sealed", box: "hi" }, "toComputer");
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(mine.received).toEqual([]);
    expect(online(theirs.devices())).toEqual(["phone"]);
  });

  it("refuses a hello without a device", async () => {
    const { url } = await relay();
    const socket = new WebSocket(`${url}/v2/connect`);
    let code: number | null = null;
    socket.addEventListener("open", () =>
      socket.send(JSON.stringify({ type: "hello", token: "token-ada" })),
    );

    socket.addEventListener("close", (event) => (code = event.code));
    await until(() => code !== null);
    expect(code).toBe(4001);
  });
});
