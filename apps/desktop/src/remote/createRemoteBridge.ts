import type { RemoteBridge, RemoteState } from "@mp-lb/simplkode-core";
import type { IpcRenderer } from "electron";
import { remoteChannels } from "./remoteChannels";

/** Remote control for the window: its state, turning it on and off, and pairing. */
export const createRemoteBridge = (ipcRenderer: IpcRenderer): RemoteBridge => ({
  getState: () => ipcRenderer.invoke(remoteChannels.getState),
  setEnabled: (enabled) =>
    ipcRenderer.invoke(remoteChannels.setEnabled, enabled),
  newPin: () => ipcRenderer.invoke(remoteChannels.newPin),
  removePhone: (id) => ipcRenderer.invoke(remoteChannels.removePhone, id),
  onState: (listener) => {
    const handler = (_event: unknown, state: RemoteState) => listener(state);
    ipcRenderer.on(remoteChannels.state, handler);

    return () => {
      ipcRenderer.removeListener(remoteChannels.state, handler);
    };
  },
});
