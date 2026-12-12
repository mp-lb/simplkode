import {
  driveComputers,
  type FleetComputer,
  type FleetSend,
  joinFleet,
  newDeviceKeys,
} from "@mp-lb/simplkode-remote-protocol";
import { startRelay } from "@mp-lb/simplkode-remote-relay";
import { afterEach, describe, expect, it } from "vitest";
import { echoAdapter } from "./echoAdapter.ts";
import type { RemoteAdapter } from "./RemoteAdapter.ts";
import { serveDevices } from "./serveDevices.ts";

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

const DESCRIPTOR = "/descriptor";

// Echo, except the descriptor: one message, then it closes.
const adapter: RemoteAdapter = {
  open: (path, handlers) => {
    if (path !== DESCRIPTOR) return echoAdapter.open(path, handlers);
    queueMicrotask(() => {
      handlers.onMessage("{}");
      handlers.onClose();
    });

    return { send: () => {}, close: () => {} };
  },
};

// Tokens are "token-<account>"; anything else is refused.
const relay = async () => {
  const started = await startRelay({
    verifyToken: async (token) =>
      token.startsWith("token-") ? token.slice(6) : null,
  });

  cleanups.push(() => started.stop());
  return started;
};

const member = (
  relayUrl: string,
  id: string,
  options: {
    readonly account?: string;
    readonly serve?: boolean;
    readonly allowed?: (device: string) => boolean;
  } = {},
) => {
  const keys = newDeviceKeys();

  const joined = joinFleet({
    relayUrl,
    token: async () => `token-${options.account ?? "ada"}`,
    device: { id, name: `Device ${id}` },
    keys,
    drive: (send: FleetSend) =>
      driveComputers({
        self: id,
        keys,
        send,
        descriptorPath: DESCRIPTOR,
        checkVersion: () => ({
          status: "ok",
          version: { appVersion: "test", capabilities: [] },
        }),
      }),
    serve: options.serve
      ? (send: FleetSend) =>
          serveDevices({
            self: id,
            keys,
            adapter,
            send,
            allowed: (device) => options.allowed?.(device.id) ?? true,
          })
      : undefined,
  });

  cleanups.push(() => joined.close());
  return joined;
};

const stateOf = (
  computers: ReadonlyArray<FleetComputer> | undefined,
  id: string,
) => computers?.find((computer) => computer.id === id)?.state.status;

describe("serveDevices", () => {
  it("lets a device drive a computer on its account, encrypted", async () => {
    const { url } = await relay();
    member(url, "desktop", { serve: true });
    const phone = member(url, "phone");
    await until(
      () => stateOf(phone.drive?.computers(), "desktop") === "online",
    );

    const heard: Array<string> = [];

    const stream = phone.drive?.open("desktop", "/sessions", {
      onMessage: (data) => heard.push(data),
      onClose: () => {},
    });

    stream?.send("ping");
    await until(() => heard.length === 1);
    expect(heard).toEqual(["ping"]);
  });

  it("drives several computers, and serves at the same time", async () => {
    const { url } = await relay();
    const desktop = member(url, "desktop", { serve: true });
    const laptop = member(url, "laptop", { serve: true });
    await until(
      () => stateOf(laptop.drive?.computers(), "desktop") === "online",
    );

    await until(
      () => stateOf(desktop.drive?.computers(), "laptop") === "online",
    );

    // A computer doesn't list itself.
    expect(desktop.drive?.computers().map((one) => one.id)).toEqual(["laptop"]);
  });

  it("shows a computer that went as offline, and back online", async () => {
    const { url } = await relay();
    const desktop = member(url, "desktop", { serve: true });
    const phone = member(url, "phone");
    await until(
      () => stateOf(phone.drive?.computers(), "desktop") === "online",
    );

    desktop.close();
    await until(
      () => stateOf(phone.drive?.computers(), "desktop") === "offline",
    );

    member(url, "desktop", { serve: true });
    // Same id, new keys: a new device, which it reaches again.
    await until(
      () => stateOf(phone.drive?.computers(), "desktop") === "online",
    );
  });

  it("refuses a device that isn't allowed", async () => {
    const { url } = await relay();
    member(url, "desktop", { serve: true, allowed: (id) => id !== "phone" });
    const phone = member(url, "phone");
    await until(
      () => stateOf(phone.drive?.computers(), "desktop") === "notAllowed",
    );
  });

  it("keeps accounts apart", async () => {
    const { url } = await relay();
    member(url, "desktop", { serve: true, account: "bob" });
    const phone = member(url, "phone");
    await until(() => phone.status() === "connected");
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(phone.drive?.computers()).toEqual([]);
  });
});
