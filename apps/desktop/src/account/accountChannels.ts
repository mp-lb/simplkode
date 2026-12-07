/** IPC channels behind the preload's `simplcode.account`. */
export const accountChannels = {
  getState: "simplcode:account:get-state",
  signIn: "simplcode:account:sign-in",
  signOut: "simplcode:account:sign-out",
  /** Main to window: the state changed. */
  state: "simplcode:account:state",
} as const;
