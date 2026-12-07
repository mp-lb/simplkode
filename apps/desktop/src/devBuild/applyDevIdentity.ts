import type { DevBuildInfo } from "@mp-lb/simplkode-core";
import { app } from "electron";
import { join } from "node:path";
import { describeDevBuild } from "./describeDevBuild";
import { writeDevDesktopEntry } from "./writeDevDesktopEntry";

/**
 * Gives a dev build its own name, data folder and taskbar identity so it can
 * run beside the installed app without sharing state or a dock entry.
 * Call before the app is ready.
 */
export const applyDevIdentity = (build: DevBuildInfo, icon: string) => {
  const identity = describeDevBuild(build);

  app.setName(identity.name);
  app.setPath("userData", join(app.getPath("appData"), identity.name));

  if (process.platform === "linux") {
    // Electron derives the Wayland app id and X11 window class from this.
    process.env.CHROME_DESKTOP = `${identity.appId}.desktop`;
    writeDevDesktopEntry(identity, icon);
  }

  if (process.platform === "win32") {
    app.setAppUserModelId(`dev.mp-lb.${identity.appId}`);
  }

  return identity;
};
