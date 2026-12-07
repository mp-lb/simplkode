import type { RemoteState } from "@mp-lb/simplcode-core";
import { connectEndpoint } from "@mp-lb/simplcode-remote-protocol";
import { startRelay } from "@mp-lb/simplcode-remote-relay";
import { mkdtempSync } from "node:fs";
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
  app: { getPath: () => userData, getVersion: () => "0.0.0", on: () => {} },
  ipcMain: {
    handle: (channel: string, handler: (...args: Array<unknown>) => unknown) =>
      handlers.set(channel, handler),
  },
  BrowserWindow: {
    getAllWindows: () => [
      {
        webContents: {
          send: (_channel: string, state: RemoteState) => sent.push(state),
        },
      },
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

// An account that's signed in as "ada" until `signedIn` is set false.
const account = () => {
  const listeners: Array<() => void> = [];

  const stub = {
    signedIn: true,
    change: (next: boolean) => {
      stub.signedIn = next;
      for (const listener of listeners) listener();
    },
    port: {
      signedIn: () => stub.signedIn,
      onChange: (listener: () => void) => void listeners.push(listener),
      accessToken: async () => "token-ada",
    },
  };

  return stub;
};

describe("registerRemote", () => {
  it("runs the bridge while it's on and signed in, so a phone reaches it", async () => {
    const relay = await startRelay({
      verifyToken: async (token) => (token === "token-ada" ? "ada" : null),
    });

    cleanups.push(() => relay.stop());
    const signedIn = account();
    const { registerRemote } = await import("./registerRemote");
    await registerRemote({
      server: {
        httpBaseUrl: "http://127.0.0.1:1",
        bearerToken: Promise.resolve("token"),
      },
      account: signedIn.port,
      relayUrl: relay.url,
      webUrl: "http://phone.test/",
    });

    cleanups.push(() => call(remoteChannels.setEnabled, false));

    expect(await call<RemoteState>(remoteChannels.getState)).toMatchObject({
      enabled: false,
      status: "off",
      webUrl: "http://phone.test/",
    });

    expect((await call<RemoteState>(remoteChannels.getState)).qrSvg).toContain(
      "<svg",
    );

    await call(remoteChannels.setEnabled, true);

    const phone = connectEndpoint({
      relayUrl: relay.url,
      role: "phone",
      token: async () => "token-ada",
      onEnvelope: () => {},
    });

    cleanups.push(() => phone.close());
    await until(() => sent.at(-1)?.status === "connected");

    // Signing out stops it, though it stays on.
    signedIn.change(false);
    expect(await call<RemoteState>(remoteChannels.getState)).toMatchObject({
      enabled: true,
      status: "off",
    });
  });

  it("remembers that it's on", async () => {
    const { registerRemote } = await import("./registerRemote");

    const input = {
      server: {
        httpBaseUrl: "http://127.0.0.1:1",
        bearerToken: Promise.resolve("token"),
      },
      account: { ...account().port, signedIn: () => false },
      relayUrl: "ws://127.0.0.1:9",
      webUrl: "http://phone.test/",
    };

    await registerRemote(input);
    await call(remoteChannels.setEnabled, true);
    handlers.clear();
    await registerRemote(input);

    expect((await call<RemoteState>(remoteChannels.getState)).enabled).toBe(
      true,
    );
  });
});
