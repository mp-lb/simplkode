import type { BrowserWindow } from "electron";

/** Brings `window` to the front, restoring it if it was minimized or hidden. */
export const showWindow = (window: BrowserWindow | null) => {
  if (!window || window.isDestroyed()) return;
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
};
