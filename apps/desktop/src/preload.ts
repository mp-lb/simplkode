import { createUpdaterBridge } from "@mp-lb/electron-kit/preload";
import { contextBridge, ipcRenderer } from "electron";

import { greetChannel } from "./greetChannel";

contextBridge.exposeInMainWorld("simplcode", {
  greet: (name: string) => ipcRenderer.invoke(greetChannel, { name }),
  updater: createUpdaterBridge(ipcRenderer),
});
