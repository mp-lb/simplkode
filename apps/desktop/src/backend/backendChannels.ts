/** IPC channels behind the preload's `simplcode.server`. */
export const backendChannels = {
  /** Synchronous: the window reads its server's address while it boots. */
  getHttpBaseUrl: "simplcode:backend:get-http-base-url",
  getBearerToken: "simplcode:backend:get-bearer-token",
} as const;
