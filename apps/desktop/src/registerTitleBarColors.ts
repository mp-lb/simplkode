import { BrowserWindow, ipcMain } from "electron";
import { setTitleBarColors } from "./titleBar";
import { titleBarChannels } from "./titleBarChannels";

const isHexColor = (value: unknown): value is string =>
  typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);

/**
 * Lets the renderer paint the window buttons to match its theme, which it
 * chooses itself (light, dark or the system's, and a grey temperature).
 */
export const registerTitleBarColors = () => {
  ipcMain.on(titleBarChannels.setColors, (event, colors: unknown) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    if (!window || typeof colors !== "object" || colors === null) return;

    const { color, symbolColor } = colors as Record<string, unknown>;
    if (!isHexColor(color) || !isHexColor(symbolColor)) return;

    setTitleBarColors(window, { color, symbolColor });
  });
};
