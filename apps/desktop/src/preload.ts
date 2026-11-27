import { createUpdaterBridge } from "@mp-lb/electron-kit/preload";
import { contextBridge, ipcRenderer } from "electron";

import { readBuildInfoArgument } from "./devBuild/readBuildInfoArgument";

contextBridge.exposeInMainWorld("simplcode", {
  build: readBuildInfoArgument(process.argv),
  updater: createUpdaterBridge(ipcRenderer),
});
