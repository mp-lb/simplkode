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

// The renderer's --background and --foreground, so the window buttons sit on
// the toolbar seamlessly. The renderer follows the system theme, as these do.
const overlayColors = () =>
  nativeTheme.shouldUseDarkColors
    ? { color: "#0c0a09", symbolColor: "#fafaf9" }
    : { color: "#ffffff", symbolColor: "#1c1917" };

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

/** Repaints the window buttons when the system switches between light and dark. */
export const followThemeInTitleBar = (window: BrowserWindow) => {
  if (process.platform === "darwin") return () => {};

  const update = () => {
    if (!window.isDestroyed())
      window.setTitleBarOverlay({ height: HEIGHT, ...overlayColors() });
  };

  nativeTheme.on("updated", update);
  return () => nativeTheme.off("updated", update);
};
