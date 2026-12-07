import { BrowserWindow, dialog, ipcMain, shell } from "electron";
import { stat } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join, sep } from "node:path";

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

/** `path` with the home folder written as `~`, as settings keep folders. */
const contractHome = (path: string): string => {
  const home = homedir();
  if (path === home) return "~";
  return path.startsWith(home + sep)
    ? `~/${path.slice(home.length + 1)}`
    : path;
};

/**
 * Lets the renderer open a folder in the system's file manager. Only
 * folders: opening a file would run it with its default app. It can also
 * ask the user to pick a folder (or make one), starting at `startAt` when
 * that exists.
 */
export const registerFolders = () => {
  ipcMain.handle(folderChannels.open, async (_event, given: unknown) => {
    if (typeof given !== "string") return false;
    const path = expandHome(given);
    if (!(await isFolder(path))) return false;

    return (await shell.openPath(path)) === "";
  });

  ipcMain.handle(folderChannels.pick, async (event, startAt: unknown) => {
    const start = typeof startAt === "string" ? expandHome(startAt) : homedir();

    const options: Electron.OpenDialogOptions = {
      defaultPath: (await isFolder(start)) ? start : homedir(),
      properties: ["openDirectory", "createDirectory"],
    };

    const window = BrowserWindow.fromWebContents(event.sender);

    const result = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options);

    const picked = result.filePaths[0];

    return result.canceled || !picked ? null : contractHome(picked);
  });
};
