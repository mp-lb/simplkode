import { app } from "electron";
import { join } from "node:path";
import { moveLegacyFolder } from "./moveLegacyFolder";

/**
 * Moves Electron's `userData` folder (account, server and remote control
 * state) from its name before the rename, `legacyName` in `appData`. Call
 * before anything reads `userData`, after a dev build has set its own.
 */
export const moveLegacyUserData = (legacyName: string) =>
  app.setPath(
    "userData",
    moveLegacyFolder({
      legacy: join(app.getPath("appData"), legacyName),
      current: app.getPath("userData"),
      warn: console.warn,
      // Chromium creates userData (Crashpad and the like) before this runs;
      // these are what make it the app's own.
      ownEntries: ["account", "server", "remote"],
    }),
  );
