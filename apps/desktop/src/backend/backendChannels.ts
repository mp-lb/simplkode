/** IPC channels behind the preload's `simplkode.server`. */
export const backendChannels = {
  /** Synchronous: the window reads its server's address while it boots. */
  getHttpBaseUrl: "simplkode:backend:get-http-base-url",
  getBearerToken: "simplkode:backend:get-bearer-token",
} as const;
