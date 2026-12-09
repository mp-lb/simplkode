import { setupDesktopUpdates } from "@mp-lb/electron-kit";
import type { BrowserWindow } from "electron";
import { autoUpdater } from "electron-updater";

// ArcNet desktop releases publish this feed from mp-lb/releases.
const updateFeedUrl =
  "https://raw.githubusercontent.com/mp-lb/releases/main/feeds/simplkode/";

export const setupUpdates = (getWindow: () => BrowserWindow | null) =>
  setupDesktopUpdates({
    updater: autoUpdater,
    feed: { provider: "generic", url: updateFeedUrl },
    getWindow,
  });
