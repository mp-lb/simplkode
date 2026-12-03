/** IPC channels behind the preload's `simplcode.remote`. */
export const remoteChannels = {
  getState: "simplcode:remote:get-state",
  /** Sets the relay and phone page addresses; empty strings clear them. */
  configure: "simplcode:remote:configure",
  pair: "simplcode:remote:pair",
  unpair: "simplcode:remote:unpair",
  /** Main to window: the state changed. */
  state: "simplcode:remote:state",
} as const;
