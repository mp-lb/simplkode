import type { BrowserWindow, IpcMainInvokeEvent } from "electron";

export const isMainWindowSender = (
  event: IpcMainInvokeEvent,
  window: BrowserWindow | null,
) => event.sender === window?.webContents;
