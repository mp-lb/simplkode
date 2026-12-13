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
import { applyDevIdentity } from "./devBuild/applyDevIdentity";
import { buildInfoArgument } from "./devBuild/buildInfoArgument";
import { readBuildInfo } from "./devBuild/readBuildInfo";
import { claimSingleInstance } from "./claimSingleInstance";
import { showWindow } from "./showWindow";
import { registerBackend } from "./backend/registerBackend";
import { registerFolders } from "./folders/registerFolders";
import { fleetEnvironment } from "./fleet/fleetEnvironment";
import { registerTitleBarColors } from "./registerTitleBarColors";
import { titleBarOptions } from "./titleBar";
import { isAppUrl } from "./isAppUrl";
import { hasProtocolHandler } from "./hasProtocolHandler";
import { isExternalLink } from "./isExternalLink";
import { setupUpdates } from "./setupUpdates";
import { logRendererErrors } from "./logRendererErrors";

// The renderer is bundled into the app. In development, DESKTOP_DEV_URL points
// at the renderer's Vite dev server for hot reload.
const rendererFile = join(__dirname, "renderer/index.html");
const devUrl = app.isPackaged ? undefined : process.env.DESKTOP_DEV_URL;
const appUrl = devUrl ?? pathToFileURL(rendererFile).href;

// Dev builds run beside the installed app under their own name, data folder,
// icon and taskbar entry. This must happen before the app is ready.
const build = readBuildInfo();
const devIcon = join(__dirname, "../dev-assets/icon-dev.png");

const devIdentity =
  build.kind === "dev" ? applyDevIdentity(build, devIcon) : undefined;

let mainWindow: BrowserWindow | null = null;

// One copy per data folder: a second launch shows this window instead of
// starting a server that would find the data locked.
const ownsInstance = claimSingleInstance(() => showWindow(mainWindow));

const loadApp = (window: BrowserWindow) =>
  devUrl ? window.loadURL(devUrl) : window.loadFile(rendererFile);

const createMainWindow = () => {
  const linux = process.platform === "linux";

  const window = new BrowserWindow(
    getWindowOptionsWithSavedState({
      width: 1280,
      height: 850,
      show: !linux,
      title: devIdentity?.title ?? "simplkode",
      ...titleBarOptions(),
      icon: devIdentity
        ? devIcon
        : linux
          ? join(__dirname, "../assets/icon-linux.png")
          : undefined,
      webPreferences: {
        additionalArguments: [`${buildInfoArgument}${JSON.stringify(build)}`],
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
        preload: join(__dirname, "preload.js"),
      },
    }),
  );

  rememberWindowState(window);
  // Keep the dev title; the renderer's <title> would otherwise replace it.
  if (devIdentity)
    window.on("page-title-updated", (event) => event.preventDefault());
  if (linux) window.once("ready-to-show", () => window.show());

  window.webContents.setWindowOpenHandler(({ url }) => {
    if (isExternalLink(url, hasProtocolHandler)) void shell.openExternal(url);
    return { action: "deny" };
  });

  window.webContents.on("will-navigate", (event, url) => {
    if (isAppUrl(url, appUrl)) return;
    event.preventDefault();
    if (isExternalLink(url, hasProtocolHandler)) void shell.openExternal(url);
  });

  logRendererErrors(window.webContents);

  const stopObserving = handleRendererFailure({
    window,
    onFailure: ({ reason, exitCode }) => {
      console.error(`[renderer] process gone: ${reason} (exit ${exitCode})`);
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

const start = async () => {
  // Packaged macOS apps use the bundle icon; dev builds show the dev icon.
  if (devIdentity) app.dock?.setIcon(devIcon);
  if (process.platform !== "darwin") Menu.setApplicationMenu(null);

  // The server runs the account and the fleet; it inherits this environment.
  Object.assign(process.env, fleetEnvironment(build));
  await registerBackend();

  registerTitleBarColors();
  registerFolders();

  mainWindow = createMainWindow();
  keepWindowAvailable(app, mainWindow, nativeAutoUpdater);
  setupUpdates(() => mainWindow);
};

if (ownsInstance) void app.whenReady().then(start);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
