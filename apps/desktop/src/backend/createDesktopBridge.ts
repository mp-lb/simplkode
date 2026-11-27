import type { IpcRenderer } from "electron";
import { backendChannels } from "./backendChannels";

/**
 * The part of T3 Code's `window.desktopBridge` its connection code uses
 * (DesktopBridge in packages/contracts/src/ipc.ts). Members Simplcode doesn't
 * offer are left out; calling one throws in the renderer.
 */
export const createDesktopBridge = (ipcRenderer: IpcRenderer) => ({
  getLocalEnvironmentBootstraps: () =>
    ipcRenderer.sendSync(backendChannels.getBootstraps),
  getLocalEnvironmentBearerToken: (): Promise<string> =>
    ipcRenderer.invoke(backendChannels.getBearerToken),
  pickFolder: (options?: {
    initialPath?: string | null;
  }): Promise<string | null> =>
    ipcRenderer.invoke(
      backendChannels.pickFolder,
      options?.initialPath ?? null,
    ),
  getClientSettings: (): Promise<unknown> =>
    ipcRenderer.invoke(backendChannels.getClientSettings),
  setClientSettings: (settings: unknown): Promise<void> =>
    ipcRenderer.invoke(backendChannels.setClientSettings, settings),
  getLocalEnvironmentEnabled: () => true,
  getAppBranding: () => null,
  getRelayTelemetryEnabled: () => false,
  getClientPlatform: () => process.platform,
  getConnectionCatalog: async () => null,
  setConnectionCatalog: async () => false,
});
