import { simplkodeAdapter, startBridge } from "@mp-lb/simplkode-remote-bridge";
import type { RemoteState } from "@mp-lb/simplkode-core";
import { app, ipcMain } from "electron";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import QRCode from "qrcode";
import { sendToWindows } from "../sendToWindows";
import { openPairingFile } from "./pairingFile";
import { remoteChannels } from "./remoteChannels";

/**
 * Remote control inside the desktop app: remembers whether it's on
 * (remote/remote.json beside the app's settings) and its pairing
 * (remote/pairing.json, encrypted), and runs the bridge while it's on and
 * the account is signed in. The bridge signs in to the relay with the
 * account, talks to paired phones end-to-end encrypted, and reaches the
 * app's own server with the app's sign-in.
 */
export const registerRemote = async (input: {
  readonly server: {
    readonly httpBaseUrl: string;
    readonly bearerToken: Promise<string>;
  };
  readonly account: {
    readonly signedIn: () => boolean;
    readonly onChange: (listener: () => void) => void;
    readonly accessToken: () => Promise<string>;
  };
  readonly relayUrl: string;
  readonly webUrl: string;
}) => {
  const folder = join(app.getPath("userData"), "remote");
  const file = join(folder, "remote.json");
  let enabled = (await readEnabled(file)) ?? false;

  const pairing = await openPairingFile(join(folder, "pairing.json"), () =>
    announce(),
  );

  let bridge: ReturnType<typeof startBridge> | null = null;
  let status: RemoteState["status"] = "off";
  const qrSvg = await QRCode.toString(input.webUrl, { type: "svg", margin: 1 });

  const state = (): RemoteState => ({
    enabled,
    status,
    webUrl: input.webUrl,
    qrSvg,
    pin: pairing.pin(),
    pinLocked: pairing.locked(),
    phones: pairing.phones(),
  });

  const announce = () => sendToWindows(remoteChannels.state, state());

  // Runs the bridge exactly when it should: on, and signed in.
  const sync = () => {
    const shouldRun = enabled && input.account.signedIn();
    if (shouldRun === (bridge !== null)) return;
    bridge?.stop();
    bridge = null;
    status = "off";

    if (shouldRun) {
      bridge = startBridge({
        relayUrl: input.relayUrl,
        token: input.account.accessToken,
        adapter: simplkodeAdapter({
          httpBaseUrl: input.server.httpBaseUrl,
          bearerToken: () => input.server.bearerToken,
          appVersion: app.getVersion(),
        }),
        pairing: pairing.store,
        onStatus: (next) => {
          status = next;
          announce();
        },
      });

      status = bridge.status();
    }

    announce();
  };

  sync();
  input.account.onChange(sync);

  ipcMain.handle(remoteChannels.getState, () => state());
  ipcMain.handle(remoteChannels.setEnabled, async (_event, next: boolean) => {
    enabled = next;
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, `${JSON.stringify({ enabled }, null, 2)}\n`);
    sync();
  });

  ipcMain.handle(remoteChannels.newPin, () => pairing.newPin());
  ipcMain.handle(remoteChannels.removePhone, (_event, id: string) => {
    pairing.removePhone(id);
    bridge?.revoke(id);
  });

  app.on("before-quit", () => bridge?.stop());
};

const readEnabled = async (file: string): Promise<boolean | null> => {
  try {
    const saved = JSON.parse(await readFile(file, "utf8")) as {
      enabled?: unknown;
    };

    return typeof saved.enabled === "boolean" ? saved.enabled : null;
  } catch {
    return null;
  }
};
