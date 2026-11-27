import { createUpdaterBridge } from "@mp-lb/electron-kit/preload";
import { contextBridge, ipcRenderer } from "electron";

import { createDesktopBridge } from "./backend/createDesktopBridge";
import { readBuildInfoArgument } from "./devBuild/readBuildInfoArgument";

contextBridge.exposeInMainWorld("simplcode", {
  build: readBuildInfoArgument(process.argv),
  updater: createUpdaterBridge(ipcRenderer),
});

// T3 Code's ported connection code reaches the local server through this.
contextBridge.exposeInMainWorld(
  "desktopBridge",
  createDesktopBridge(ipcRenderer),
);
