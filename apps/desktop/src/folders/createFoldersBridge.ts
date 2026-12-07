import type { IpcRenderer } from "electron";

import { folderChannels } from "./folderChannels";

/** Opening folders in the system's file manager, and picking one. */
export const createFoldersBridge = (ipcRenderer: IpcRenderer) => ({
  open: (path: string): Promise<boolean> =>
    ipcRenderer.invoke(folderChannels.open, path),
  pick: (startAt: string): Promise<string | null> =>
    ipcRenderer.invoke(folderChannels.pick, startAt),
});
