import {
  getWindowOptionsWithSavedState,
  handleRendererFailure,
  keepWindowAvailable,
  rememberWindowState,
} from "@mp-lb/electron-kit";
import {
  app,
  BrowserWindow,
  Menu,
  autoUpdater as nativeAutoUpdater,
  shell,
} from "electron";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { isAppUrl } from "./isAppUrl";
import { registerGreeting } from "./registerGreeting";
import { setupUpdates } from "./setupUpdates";

// The renderer is bundled into the app. In development, DESKTOP_DEV_URL points
// at the renderer's Vite dev server for hot reload.
const rendererFile = join(__dirname, "renderer/index.html");
const devUrl = app.isPackaged ? undefined : process.env.DESKTOP_DEV_URL;
const appUrl = devUrl ?? pathToFileURL(rendererFile).href;

let mainWindow: BrowserWindow | null = null;

const loadApp = (window: BrowserWindow) =>
  devUrl ? window.loadURL(devUrl) : window.loadFile(rendererFile);

const createMainWindow = () => {
  const linux = process.platform === "linux";

  const window = new BrowserWindow(
    getWindowOptionsWithSavedState({
      width: 1280,
      height: 850,
      show: !linux,
      icon:
        app.isPackaged && linux
          ? join(__dirname, "../assets/icon-linux.png")
          : undefined,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
        preload: join(__dirname, "preload.js"),
      },
    }),
  );

  rememberWindowState(window);
  if (linux) window.once("ready-to-show", () => window.show());

  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) void shell.openExternal(url);
    return { action: "deny" };
  });

  window.webContents.on("will-navigate", (event, url) => {
    if (isAppUrl(url, appUrl)) return;
    event.preventDefault();
    if (url.startsWith("https://")) void shell.openExternal(url);
  });

  const stopObserving = handleRendererFailure({
    window,
    onFailure: () => {
      if (!window.isDestroyed()) void loadApp(window);
    },
  });

  window.once("closed", () => {
    stopObserving();
    if (mainWindow === window) mainWindow = null;
  });

  void loadApp(window);
  return window;
};

void app.whenReady().then(() => {
  // Keep Electron's development icon; packaged macOS apps use the bundle icon.
  if (process.platform !== "darwin") Menu.setApplicationMenu(null);

  registerGreeting(() => mainWindow);
  mainWindow = createMainWindow();
  keepWindowAvailable(app, mainWindow, nativeAutoUpdater);
  setupUpdates(() => mainWindow);
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
