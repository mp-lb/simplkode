/** How the renderer reaches the local server: T3's HTTP and WebSocket API. */
export type BackendConnection = {
  httpBaseUrl: string;
  wsBaseUrl: string;
  /** Bearer token from exchanging the bootstrap token at /oauth/token. */
  bearerToken: string;
};
