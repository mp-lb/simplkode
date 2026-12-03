import { ipcMain, shell } from "electron";
import { stat } from "node:fs/promises";
import { isAbsolute } from "node:path";

import { folderChannels } from "./folderChannels";

/** Whether `path` is an absolute path to an existing folder. */
const isFolder = async (path: string): Promise<boolean> => {
  if (!isAbsolute(path)) return false;

  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
};

/**
 * Lets the renderer open a folder in the system's file manager. Only
 * folders: opening a file would run it with its default app.
 */
export const registerFolders = () => {
  ipcMain.handle(folderChannels.open, async (_event, path: unknown) => {
    if (typeof path !== "string" || !(await isFolder(path))) return false;

    return (await shell.openPath(path)) === "";
  });
};
