import { ipcMain, type BrowserWindow } from "electron";
import { greet } from "./greet";
import { greetChannel } from "./greetChannel";

/** Answers greeting requests from the main window only. */
export const registerGreeting = (getWindow: () => BrowserWindow | null) => {
  ipcMain.handle(greetChannel, (event, input: unknown) => {
    if (event.sender !== getWindow()?.webContents) {
      throw new Error("Unauthorized sender");
    }

    return greet(input);
  });
};
