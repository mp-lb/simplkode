import { createUpdaterBridge } from "@mp-lb/electron-kit/preload";
import { contextBridge, ipcRenderer } from "electron";

import { createAccountBridge } from "./account/createAccountBridge";
import { createServerBridge } from "./backend/createServerBridge";
import { createFoldersBridge } from "./folders/createFoldersBridge";
import { createRemoteBridge } from "./remote/createRemoteBridge";
import { readBuildInfoArgument } from "./devBuild/readBuildInfoArgument";
import { titleBarChannels } from "./titleBarChannels";

contextBridge.exposeInMainWorld("simplkode", {
  build: readBuildInfoArgument(process.argv),
  updater: createUpdaterBridge(ipcRenderer),
  server: createServerBridge(ipcRenderer),
  account: createAccountBridge(ipcRenderer),
  remote: createRemoteBridge(ipcRenderer),
  folders: createFoldersBridge(ipcRenderer),
  titleBar: {
    setColors: (colors: { color: string; symbolColor: string }) =>
      ipcRenderer.send(titleBarChannels.setColors, colors),
  },
});
