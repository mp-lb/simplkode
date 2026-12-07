import { app, ipcMain } from "electron";
import { join } from "node:path";
import { moveLegacyFolder } from "../folders/moveLegacyFolder";
import { backendChannels } from "./backendChannels";
import { startBackend } from "./startBackend";

/**
 * Starts the local server and tells the window how to reach it, after moving
 * the chats folder in Documents from its name before the rename. Waits for the
 * server to exit before the app finishes quitting, so a restart after an
 * update never races against the previous server's ownership lock.
 */
export const registerBackend = async (folderNames: {
  readonly current: string;
  readonly legacy: string;
}) => {
  const documents = app.getPath("documents");

  const backend = await startBackend({
    // The packaged app runs the bundled server (tsup.config.ts); development
    // runs it from source, as Electron's Node strips types.
    entry: app.isPackaged
      ? join(__dirname, "server.mjs")
      : join(__dirname, "../../server/src/simplkode/main.ts"),
    home: join(app.getPath("userData"), "server"),
    // ~/Documents/simplkode, or ~/Documents/simplkode dev for a dev build.
    dataDir: moveLegacyFolder({
      legacy: join(documents, folderNames.legacy),
      current: join(documents, folderNames.current),
      warn: console.warn,
    }),
  });

  ipcMain.on(backendChannels.getHttpBaseUrl, (event) => {
    event.returnValue = backend.httpBaseUrl;
  });

  ipcMain.handle(backendChannels.getBearerToken, () => backend.bearerToken);

  let quitting = false;
  let stopped = false;

  app.on("before-quit", (event) => {
    if (stopped) return;
    event.preventDefault();
    if (quitting) return;
    quitting = true;
    void backend.stop().finally(() => {
      stopped = true;
      app.quit();
    });
  });

  return backend;
};
