import type { IpcRenderer } from "electron";
import type { BackendConnection } from "./BackendConnection";
import { backendChannels } from "./backendChannels";

/** The renderer's view of the local server, exposed by the preload script. */
export const createBackendBridge = (ipcRenderer: IpcRenderer) => ({
  getConnection: (): Promise<BackendConnection> =>
    ipcRenderer.invoke(backendChannels.getConnection),
});
