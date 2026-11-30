import { createUpdaterBridge } from "@mp-lb/electron-kit/preload";
import { contextBridge, ipcRenderer } from "electron";

import { createServerBridge } from "./backend/createServerBridge";
import { readBuildInfoArgument } from "./devBuild/readBuildInfoArgument";
import { titleBarChannels } from "./titleBarChannels";

contextBridge.exposeInMainWorld("simplcode", {
  build: readBuildInfoArgument(process.argv),
  updater: createUpdaterBridge(ipcRenderer),
  server: createServerBridge(ipcRenderer),
  titleBar: {
    setColors: (colors: { color: string; symbolColor: string }) =>
      ipcRenderer.send(titleBarChannels.setColors, colors),
  },
});
