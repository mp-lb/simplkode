import type { IpcRenderer } from "electron";
import { backendChannels } from "./backendChannels";

/** How the window reaches the local server: its address and a sign-in token. */
export const createServerBridge = (ipcRenderer: IpcRenderer) => ({
  httpBaseUrl: ipcRenderer.sendSync(backendChannels.getHttpBaseUrl) as string,
  bearerToken: (): Promise<string> =>
    ipcRenderer.invoke(backendChannels.getBearerToken),
});
