import type { IpcRenderer } from "electron";

import { folderChannels } from "./folderChannels";

/** Opening folders in the system's file manager. */
export const createFoldersBridge = (ipcRenderer: IpcRenderer) => ({
  open: (path: string): Promise<boolean> =>
    ipcRenderer.invoke(folderChannels.open, path),
});
