import { app, BrowserWindow, dialog, ipcMain } from "electron";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { backendChannels } from "./backendChannels";
import { startBackend } from "./startBackend";

// T3 Code's id for the desktop app's own server (PRIMARY_LOCAL_ENVIRONMENT_ID).
const primaryEnvironmentId = "primary";

/**
 * Starts the local server and answers the window's questions about it in
 * T3 Code's desktop bridge shape. Stops the server when the app quits.
 * Resolves once the port is chosen, before the server is up.
 */
export const registerBackend = async () => {
  const backend = await startBackend({
    // Development runs the server from source; Electron's Node strips types.
    entry: join(__dirname, "../../server/src/simplcode/main.ts"),
    home: join(app.getPath("userData"), "server"),
  });

  ipcMain.on(backendChannels.getBootstraps, (event) => {
    event.returnValue = [
      {
        id: primaryEnvironmentId,
        label: "This computer",
        httpBaseUrl: backend.httpBaseUrl,
        wsBaseUrl: backend.wsBaseUrl,
      },
    ];
  });

  ipcMain.handle(backendChannels.getBearerToken, () => backend.bearerToken);

  // T3 Code's client settings (theme, language, …) live with the desktop app.
  const clientSettingsFile = join(
    app.getPath("userData"),
    "client-settings.json",
  );

  ipcMain.handle(backendChannels.getClientSettings, () => {
    try {
      return JSON.parse(readFileSync(clientSettingsFile, "utf8")) as unknown;
    } catch {
      return null;
    }
  });

  ipcMain.handle(
    backendChannels.setClientSettings,
    (_event, settings: unknown) =>
      writeFileSync(clientSettingsFile, JSON.stringify(settings)),
  );

  ipcMain.handle(
    backendChannels.pickFolder,
    async (event, initialPath: string | null) => {
      const window = BrowserWindow.fromWebContents(event.sender);

      const options = {
        properties: ["openDirectory" as const, "createDirectory" as const],
        ...(initialPath ? { defaultPath: initialPath } : {}),
      };

      const result = window
        ? await dialog.showOpenDialog(window, options)
        : await dialog.showOpenDialog(options);

      return result.canceled ? null : (result.filePaths[0] ?? null);
    },
  );

  app.on("before-quit", backend.stop);
};
