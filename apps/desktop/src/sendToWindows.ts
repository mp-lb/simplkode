import { BrowserWindow } from "electron";

/** Sends `message` on `channel` to every window. */
export const sendToWindows = (channel: string, message: unknown) => {
  for (const window of BrowserWindow.getAllWindows())
    window.webContents.send(channel, message);
};
