import { ipcMain, shell } from "electron";
import { stat } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";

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

/** `path` with a leading `~` as the home folder, as repo paths are written. */
const expandHome = (path: string): string =>
  path === "~" || /^~[/\\]/.test(path) ? join(homedir(), path.slice(1)) : path;

/**
 * Lets the renderer open a folder in the system's file manager. Only
 * folders: opening a file would run it with its default app.
 */
export const registerFolders = () => {
  ipcMain.handle(folderChannels.open, async (_event, given: unknown) => {
    if (typeof given !== "string") return false;
    const path = expandHome(given);
    if (!(await isFolder(path))) return false;

    return (await shell.openPath(path)) === "";
  });
};
