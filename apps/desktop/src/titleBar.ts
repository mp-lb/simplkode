import {
  type BrowserWindow,
  type BrowserWindowConstructorOptions,
  nativeTheme,
} from "electron";

/**
 * The renderer's toolbar height (h-8) less its 1px bottom border, so the
 * window buttons cover the toolbar but its border still runs the full width.
 */
const HEIGHT = 31;

// Roughly the renderer's default --toolbar and --foreground, for until it has
// loaded and sent its own (see syncTitleBarColors.ts in apps/renderer).
const overlayColors = () =>
  nativeTheme.shouldUseDarkColors
    ? { color: "#181513", symbolColor: "#fafaf9" }
    : { color: "#f2edeb", symbolColor: "#1c1917" };

/**
 * No system title bar: the renderer's toolbar takes its place, and the
 * system's window buttons are drawn over its far end (on macOS, the traffic
 * lights at its start). The toolbar keeps clear of them with the
 * `titlebar-area-*` CSS environment variables.
 */
export const titleBarOptions = (): BrowserWindowConstructorOptions =>
  process.platform === "darwin"
    ? {
        titleBarStyle: "hidden",
        titleBarOverlay: { height: HEIGHT },
        trafficLightPosition: { x: 12, y: 9 },
      }
    : {
        titleBarStyle: "hidden",
        titleBarOverlay: { height: HEIGHT, ...overlayColors() },
      };

/** Repaints the window buttons in the renderer's current colors. */
export const setTitleBarColors = (
  window: BrowserWindow,
  colors: { color: string; symbolColor: string },
) => {
  if (process.platform === "darwin" || window.isDestroyed()) return;
  window.setTitleBarOverlay({ height: HEIGHT, ...colors });
};
