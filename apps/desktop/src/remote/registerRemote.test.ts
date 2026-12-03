import type { RemoteState } from "@mp-lb/simplcode-core";
import { connectEndpoint, readPairingLink } from "@mp-lb/simplcode-remote-protocol";
import { startRelay } from "@mp-lb/simplcode-remote-relay";
import { mkdtempSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { remoteChannels } from "./remoteChannels";

// Electron stands in: IPC handlers are kept to call directly, and the
// window's state messages are recorded.
const handlers = new Map<string, (...args: Array<unknown>) => unknown>();
const sent: Array<RemoteState> = [];
let userData = "";
vi.mock("electron", () => ({
  app: { getPath: () => userData, on: () => {} },
  ipcMain: {
    handle: (channel: string, handler: (...args: Array<unknown>) => unknown) =>
      handlers.set(channel, handler),
  },
  BrowserWindow: {
    getAllWindows: () => [
      { webContents: { send: (_channel: string, state: RemoteState) => sent.push(state) } },
    ],
  },
}));

const call = <T>(channel: string, ...args: Array<unknown>) =>
  handlers.get(channel)?.({}, ...args) as Promise<T>;

const until = async (check: () => boolean) => {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > 3000) throw new Error("Timed out");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
};

const cleanups: Array<() => unknown> = [];
beforeEach(() => {
  handlers.clear();
  sent.length = 0;
  userData = mkdtempSync(join(tmpdir(), "simplcode-remote-"));
});
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

describe("registerRemote", () => {
  it("stays off until configured, then pairs and runs the bridge", async () => {
    const relay = await startRelay({});
    cleanups.push(() => relay.stop());
    const { registerRemote } = await import("./registerRemote");
    await registerRemote({ httpBaseUrl: "http://127.0.0.1:1", bearerToken: Promise.resolve("token") });
    cleanups.push(() => call(remoteChannels.unpair));

    expect(await call<RemoteState>(remoteChannels.getState)).toMatchObject({
      relayUrl: null,
      webUrl: null,
      paired: false,
      status: "off",
    });

    await call(remoteChannels.configure, { relayUrl: relay.url, webUrl: "http://phone.test/" });
    await call(remoteChannels.pair);
    const paired = await call<RemoteState>(remoteChannels.getState);
    expect(paired.paired).toBe(true);
    expect(paired.qrSvg).toContain("<svg");
    const pairing = readPairingLink(paired.link ?? "");
    expect(pairing?.relayUrl).toBe(relay.url);

    // The pairing is kept for this user only, as it holds the key.
    const file = join(userData, "remote", "remote.json");
    expect(statSync(file).mode & 0o777).toBe(0o600);
    expect(readFileSync(file, "utf8")).toContain(pairing?.key);

    // A phone with the link reaches the bridge.
    const phone = connectEndpoint({ pairing: pairing!, role: "phone", onEnvelope: () => {} });
    cleanups.push(() => phone.close());
    await until(() => sent.at(-1)?.status === "connected");

    await call(remoteChannels.unpair);
    expect(await call<RemoteState>(remoteChannels.getState)).toMatchObject({
      paired: false,
      status: "off",
      link: null,
    });
  });

  it("drops the pairing when the relay changes", async () => {
    const { registerRemote } = await import("./registerRemote");
    await registerRemote({ httpBaseUrl: "http://127.0.0.1:1", bearerToken: Promise.resolve("token") });
    await call(remoteChannels.configure, { relayUrl: "ws://127.0.0.1:9", webUrl: "http://phone.test/" });
    await call(remoteChannels.pair);
    cleanups.push(() => call(remoteChannels.unpair));
    await call(remoteChannels.configure, { relayUrl: "ws://127.0.0.1:10", webUrl: "http://phone.test/" });

    expect((await call<RemoteState>(remoteChannels.getState)).paired).toBe(false);
  });
});
