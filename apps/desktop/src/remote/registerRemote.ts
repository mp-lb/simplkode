import { simplcodeAdapter, startBridge } from "@mp-lb/simplcode-remote-bridge";
import type { RemoteState } from "@mp-lb/simplcode-core";
import {
  newPairing,
  pairingLink,
  type RemotePairing,
} from "@mp-lb/simplcode-remote-protocol";
import { app, BrowserWindow, ipcMain } from "electron";
import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import QRCode from "qrcode";
import { remoteChannels } from "./remoteChannels";

type Saved = {
  relayUrl: string | null;
  webUrl: string | null;
  pairing: RemotePairing | null;
};

const empty: Saved = { relayUrl: null, webUrl: null, pairing: null };

/**
 * Remote control inside the desktop app: keeps the relay and phone page
 * addresses and the pairing (in remote.json beside the app's settings,
 * readable only by this user, as it holds the key), and runs the bridge
 * while both are set and a phone is paired. The bridge reaches the app's
 * own server with the app's sign-in.
 */
export const registerRemote = async (server: {
  readonly httpBaseUrl: string;
  readonly bearerToken: Promise<string>;
}) => {
  const file = join(app.getPath("userData"), "remote", "remote.json");
  let saved: Saved = { ...empty, ...(await readJson(file)) };
  let bridge: ReturnType<typeof startBridge> | null = null;
  let status: RemoteState["status"] = "off";

  const save = async () => {
    await mkdir(dirname(file), { recursive: true, mode: 0o700 });
    await writeFile(file, `${JSON.stringify(saved, null, 2)}\n`, {
      mode: 0o600,
    });

    await chmod(file, 0o600);
  };

  const state = async (): Promise<RemoteState> => {
    const link =
      saved.pairing && saved.webUrl
        ? pairingLink(saved.webUrl, saved.pairing)
        : null;

    return {
      relayUrl: saved.relayUrl,
      webUrl: saved.webUrl,
      paired: saved.pairing !== null,
      status,
      link,
      qrSvg: link
        ? await QRCode.toString(link, { type: "svg", margin: 1 })
        : null,
    };
  };

  const announce = async () => {
    const current = await state();
    for (const window of BrowserWindow.getAllWindows())
      window.webContents.send(remoteChannels.state, current);
  };

  // Runs the bridge exactly when it should: configured and paired.
  const sync = () => {
    bridge?.stop();
    bridge = null;
    status = "off";
    if (!saved.relayUrl || !saved.webUrl || !saved.pairing) return;
    bridge = startBridge({
      pairing: saved.pairing,
      adapter: simplcodeAdapter({
        httpBaseUrl: server.httpBaseUrl,
        bearerToken: () => server.bearerToken,
      }),
      onStatus: (next) => {
        status = next;
        void announce();
      },
    });

    status = bridge.status();
  };

  sync();

  ipcMain.handle(remoteChannels.getState, () => state());
  ipcMain.handle(
    remoteChannels.configure,
    async (_event, input: { relayUrl: string; webUrl: string }) => {
      const relayUrl = input.relayUrl.trim() || null;
      const webUrl = input.webUrl.trim() || null;
      // A different relay can't reach the old pairing's channel: pair again.
      const pairing = relayUrl === saved.relayUrl ? saved.pairing : null;
      saved = { relayUrl, webUrl, pairing };
      await save();
      sync();
      await announce();
    },
  );

  ipcMain.handle(remoteChannels.pair, async () => {
    if (!saved.relayUrl) return;
    // A new key, so any phone paired before can't connect any more.
    saved = { ...saved, pairing: newPairing(saved.relayUrl) };
    await save();
    sync();
    await announce();
  });

  ipcMain.handle(remoteChannels.unpair, async () => {
    saved = { ...saved, pairing: null };
    await save();
    sync();
    await announce();
  });

  app.on("before-quit", () => bridge?.stop());
};

const readJson = async (file: string): Promise<Partial<Saved>> => {
  try {
    return JSON.parse(await readFile(file, "utf8")) as Partial<Saved>;
  } catch {
    return {};
  }
};
