import { app, ipcMain } from "electron";
import { join } from "node:path";
import { backendChannels } from "./backendChannels";
import { startBackend } from "./startBackend";

/**
 * Starts the local server and tells the window how to reach it. Stops the
 * server when the app quits. Resolves once the port is chosen, before the
 * server is up.
 */
export const registerBackend = async () => {
  const backend = await startBackend({
    // The packaged app runs the bundled server (tsup.config.ts); development
    // runs it from source, as Electron's Node strips types.
    entry: app.isPackaged
      ? join(__dirname, "server.mjs")
      : join(__dirname, "../../server/src/simplcode/main.ts"),
    home: join(app.getPath("userData"), "server"),
    // ~/Documents/Simplcode, or ~/Documents/Simplcode Dev for a dev build.
    dataDir: join(app.getPath("documents"), app.getName()),
  });

  ipcMain.on(backendChannels.getHttpBaseUrl, (event) => {
    event.returnValue = backend.httpBaseUrl;
  });

  ipcMain.handle(backendChannels.getBearerToken, () => backend.bearerToken);

  app.on("before-quit", backend.stop);

  return backend;
};
