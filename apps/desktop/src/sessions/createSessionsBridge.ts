import type { IpcRenderer, IpcRendererEvent } from "electron";
import { sessionChannels } from "./sessionChannels";

/**
 * The sessions half of `window.simplcode`. Main validates every input, so this
 * stays a thin pass-through. Types live in the renderer's DesktopBridge.
 */
export const createSessionsBridge = (ipc: IpcRenderer) => ({
  list: () => ipc.invoke(sessionChannels.list),
  get: (sessionId: string) => ipc.invoke(sessionChannels.get, sessionId),
  create: (input: unknown) => ipc.invoke(sessionChannels.create, input),
  send: (input: unknown) => ipc.invoke(sessionChannels.send, input),
  interrupt: (sessionId: string) =>
    ipc.invoke(sessionChannels.interrupt, sessionId),
  defaults: () => ipc.invoke(sessionChannels.defaults),
  pickFolder: () => ipc.invoke(sessionChannels.pickFolder),
  onChange: (listener: (change: unknown) => void) => {
    const handler = (_event: IpcRendererEvent, change: unknown) =>
      listener(change);

    ipc.on(sessionChannels.changed, handler);

    return () => {
      ipc.removeListener(sessionChannels.changed, handler);
    };
  },
});
