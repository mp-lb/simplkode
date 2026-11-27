import { app, ipcMain } from "electron";
import { join } from "node:path";
import type { BackendConnection } from "./BackendConnection";
import { backendChannels } from "./backendChannels";
import { startBackend } from "./startBackend";

/**
 * Starts the local server with the app and answers the renderer's requests
 * for how to reach it. Stops the server when the app quits.
 */
export const registerBackend = () => {
  const started = startBackend({
    // Development runs the server from source; Electron's Node strips types.
    entry: join(__dirname, "../../server/src/simplcode/main.ts"),
    home: join(app.getPath("userData"), "server"),
  });

  // Logged here; the renderer sees the rejection when it asks to connect.
  started.catch((error: unknown) => console.error(error));

  ipcMain.handle(
    backendChannels.getConnection,
    async (): Promise<BackendConnection> => (await started).connection,
  );

  app.on("before-quit", () => {
    void started.then((backend) => backend.stop()).catch(() => undefined);
  });
};
