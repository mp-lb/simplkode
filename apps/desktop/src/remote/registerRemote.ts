import { simplcodeAdapter, startBridge } from "@mp-lb/simplcode-remote-bridge";
import type { RemoteState } from "@mp-lb/simplcode-core";
import { app, ipcMain } from "electron";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import QRCode from "qrcode";
import { sendToWindows } from "../sendToWindows";
import { remoteChannels } from "./remoteChannels";

/**
 * Remote control inside the desktop app: remembers whether it's on
 * (remote/remote.json beside the app's settings), and runs the bridge
 * while it's on and the account is signed in. The bridge signs in to the
 * relay with the account, and reaches the app's own server with the app's
 * sign-in.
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
  const file = join(app.getPath("userData"), "remote", "remote.json");
  let enabled = (await readEnabled(file)) ?? false;
  let bridge: ReturnType<typeof startBridge> | null = null;
  let status: RemoteState["status"] = "off";
  const qrSvg = await QRCode.toString(input.webUrl, { type: "svg", margin: 1 });

  const state = (): RemoteState => ({
    enabled,
    status,
    webUrl: input.webUrl,
    qrSvg,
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
        adapter: simplcodeAdapter({
          httpBaseUrl: input.server.httpBaseUrl,
          bearerToken: () => input.server.bearerToken,
          appVersion: app.getVersion(),
        }),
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
