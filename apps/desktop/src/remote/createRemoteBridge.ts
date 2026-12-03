import type { RemoteBridge, RemoteState } from "@mp-lb/simplcode-core";
import type { IpcRenderer } from "electron";
import { remoteChannels } from "./remoteChannels";

/** Remote control for the window: its state, and setting it up. */
export const createRemoteBridge = (ipcRenderer: IpcRenderer): RemoteBridge => ({
  getState: () => ipcRenderer.invoke(remoteChannels.getState),
  configure: (input) => ipcRenderer.invoke(remoteChannels.configure, input),
  pair: () => ipcRenderer.invoke(remoteChannels.pair),
  unpair: () => ipcRenderer.invoke(remoteChannels.unpair),
  onState: (listener) => {
    const handler = (_event: unknown, state: RemoteState) => listener(state);
    ipcRenderer.on(remoteChannels.state, handler);

    return () => {
      ipcRenderer.removeListener(remoteChannels.state, handler);
    };
  },
});
