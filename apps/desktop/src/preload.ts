import { createUpdaterBridge } from "@mp-lb/electron-kit/preload";
import { contextBridge, ipcRenderer } from "electron";

import { createBackendBridge } from "./backend/createBackendBridge";
import { readBuildInfoArgument } from "./devBuild/readBuildInfoArgument";

contextBridge.exposeInMainWorld("simplcode", {
  build: readBuildInfoArgument(process.argv),
  backend: createBackendBridge(ipcRenderer),
  updater: createUpdaterBridge(ipcRenderer),
});
