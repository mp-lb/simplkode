/** IPC channels behind the preload's `desktopBridge`, in T3 Code's shape. */
export const backendChannels = {
  /** Synchronous: the window reads its server's URLs while it boots. */
  getBootstraps: "simplcode:backend:get-bootstraps",
  getBearerToken: "simplcode:backend:get-bearer-token",
  pickFolder: "simplcode:backend:pick-folder",
  getClientSettings: "simplcode:backend:get-client-settings",
  setClientSettings: "simplcode:backend:set-client-settings",
} as const;
