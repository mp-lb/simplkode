import { createUpdaterBridge } from "@mp-lb/electron-kit/preload";
import { contextBridge, ipcRenderer } from "electron";

import { readBuildInfoArgument } from "./devBuild/readBuildInfoArgument";
import { createSessionsBridge } from "./sessions/createSessionsBridge";

contextBridge.exposeInMainWorld("simplcode", {
  build: readBuildInfoArgument(process.argv),
  sessions: createSessionsBridge(ipcRenderer),
  updater: createUpdaterBridge(ipcRenderer),
});
