/** IPC channels behind the preload's `simplcode.remote`. */
export const remoteChannels = {
  getState: "simplcode:remote:get-state",
  setEnabled: "simplcode:remote:set-enabled",
  /** Main to window: the state changed. */
  state: "simplcode:remote:state",
} as const;
