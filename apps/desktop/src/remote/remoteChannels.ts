/** IPC channels behind the preload's `simplkode.remote`. */
export const remoteChannels = {
  getState: "simplkode:remote:get-state",
  setEnabled: "simplkode:remote:set-enabled",
  newPin: "simplkode:remote:new-pin",
  removePhone: "simplkode:remote:remove-phone",
  /** Main to window: the state changed. */
  state: "simplkode:remote:state",
} as const;
