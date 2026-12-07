/** IPC channels behind the preload's `simplkode.account`. */
export const accountChannels = {
  getState: "simplkode:account:get-state",
  signIn: "simplkode:account:sign-in",
  signOut: "simplkode:account:sign-out",
  /** Main to window: the state changed. */
  state: "simplkode:account:state",
} as const;
