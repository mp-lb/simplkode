import type { AccountBridge, AccountState } from "@mp-lb/simplkode-core";
import type { IpcRenderer } from "electron";
import { accountChannels } from "./accountChannels";

/** The MAP Lab account for the window: who's signed in, and signing in and out. */
export const createAccountBridge = (
  ipcRenderer: IpcRenderer,
): AccountBridge => ({
  getState: () => ipcRenderer.invoke(accountChannels.getState),
  signIn: () => ipcRenderer.invoke(accountChannels.signIn),
  signOut: () => ipcRenderer.invoke(accountChannels.signOut),
  onState: (listener) => {
    const handler = (_event: unknown, state: AccountState) => listener(state);
    ipcRenderer.on(accountChannels.state, handler);

    return () => {
      ipcRenderer.removeListener(accountChannels.state, handler);
    };
  },
});
