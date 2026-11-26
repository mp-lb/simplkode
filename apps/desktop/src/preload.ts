import { createUpdaterBridge } from "@mp-lb/electron-kit/preload";
import { contextBridge, ipcRenderer } from "electron";

import { readBuildInfoArgument } from "./devBuild/readBuildInfoArgument";
import { greetChannel } from "./greetChannel";

contextBridge.exposeInMainWorld("simplcode", {
  build: readBuildInfoArgument(process.argv),
  greet: (name: string) => ipcRenderer.invoke(greetChannel, { name }),
  updater: createUpdaterBridge(ipcRenderer),
});
